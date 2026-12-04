import { HttpErrorResponse } from '@angular/common/http';
import { computed, DestroyRef, inject, Injectable, signal } from '@angular/core';
import { firstValueFrom, Observable, timeout } from 'rxjs';
import { addDays, todayStr } from './dates';
import { Day, Days, emptyDay, hasData, normalizeDay } from './day.model';
import { ApiService } from './api.service';
import { AuthService } from './auth.service';
import { DEFAULT_SPLIT, findSplit, isSplitId } from './splits';
import { SettingsService } from './settings.service';

export type SyncState =
  'local' | 'syncing' | 'waking' | 'synced' | 'offline' | 'unauthorized' | 'error';

const DAYS_KEY = 'tracker-days-v1';
const DIRTY_KEY = 'tracker-dirty-v1';
const PREFS_KEY = 'tracker-prefs-v1';
const NOTES_KEY = 'tracker-notes-v1';
const NOTE_MAX = 300;
const NOTE_KEY = /^[A-Za-z0-9-]{1,40}\/[A-Za-z0-9-]{1,40}\/[A-Za-z0-9-]{1,40}$/;
const DEBOUNCE_MS = 600;
const WAKING_AFTER_MS = 3000;
const REQUEST_TIMEOUT_MS = 90_000; // Render's free tier can take ~1 min to wake
const RETRY_MS = 30_000;

function read<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) || 'null') ?? fallback;
  } catch {
    return fallback;
  }
}
function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full or blocked */
  }
}

/** Keeps only well-formed, non-empty notes. */
function cleanNotes(raw: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (raw && typeof raw === 'object') {
    for (const [k, v] of Object.entries(raw)) {
      const text = typeof v === 'string' ? v.trim().slice(0, NOTE_MAX) : '';
      if (NOTE_KEY.test(k) && text) out[k] = text;
    }
  }
  return out;
}

function loadDays(): Days {
  const raw = read<Record<string, unknown>>(DAYS_KEY, {});
  const out: Days = {};
  for (const [k, v] of Object.entries(raw)) {
    const d = normalizeDay(v, k);
    if (d) out[d.date] = d;
  }
  return out;
}

/**
 * Offline-first state. Every change is written to localStorage at once and the day is marked dirty;
 * dirty days are PUT to the server (debounced) and survive app restarts until the server confirms them.
 * Server data replaces local data only for days that have no unsynced local changes.
 */
@Injectable({ providedIn: 'root' })
export class TrackerStore {
  private readonly api = inject(ApiService);
  private readonly settings = inject(SettingsService);
  private readonly auth = inject(AuthService);

  readonly days = signal<Days>(loadDays());
  readonly cur = signal(todayStr());
  readonly sync = signal<SyncState>('local');
  readonly lastSynced = signal<Date | null>(null);

  /** date -> edit counter; a PUT only clears the flag if no newer edit happened meanwhile. */
  private readonly dirty: Record<string, number> = read(DIRTY_KEY, {});
  readonly pending = signal(Object.keys(this.dirty).length);
  private readonly timers = new Map<string, ReturnType<typeof setTimeout>>();
  private readonly chains = new Map<string, Promise<boolean>>();
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private syncing: Promise<void> | null = null;

  /** Active workout split. Synced like a day: changed locally first, pushed when the server is reachable. */
  private readonly prefs = read<{ activeSplit?: string; dirty?: boolean }>(PREFS_KEY, {});
  readonly activeSplitId = signal(
    isSplitId(this.prefs.activeSplit) ? this.prefs.activeSplit : DEFAULT_SPLIT,
  );
  readonly activeSplit = computed(() => findSplit(this.activeSplitId()));
  private prefsDirty = !!this.prefs.dirty;

  /** Standing notes on exercises ("split/workout/slot" -> text). Synced as a whole, like prefs. */
  private readonly notesStored = read<{ notes?: unknown; dirty?: boolean }>(NOTES_KEY, {});
  readonly notes = signal<Record<string, string>>(cleanNotes(this.notesStored.notes));
  private notesDirty = !!this.notesStored.dirty;

  readonly curDay = computed(() => this.days()[this.cur()] ?? emptyDay(this.cur()));
  readonly isToday = computed(() => this.cur() === todayStr());

  constructor() {
    const onVisible = () => document.visibilityState === 'visible' && this.syncAll();
    const onOnline = () => this.syncAll();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onOnline);
    inject(DestroyRef).onDestroy(() => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onOnline);
      this.timers.forEach(clearTimeout);
      if (this.retryTimer) clearTimeout(this.retryTimer);
    });
    this.syncAll();
  }

  /* ---------- navigation ---------- */
  shift(n: number) {
    this.cur.update((s) => addDays(s, n));
  }
  goToday() {
    this.cur.set(todayStr());
  }

  /* ---------- edits ---------- */
  day(s: string): Day {
    return this.days()[s] ?? emptyDay(s);
  }

  /** Applies `fn` to a copy of the day, stores it locally and queues it for the server. */
  update(s: string, fn: (d: Day) => void) {
    const d = structuredClone(this.day(s));
    fn(d);
    this.days.update((all) => ({ ...all, [s]: d }));
    write(DAYS_KEY, this.days());
    this.markDirty(s);
  }

  /** Merges imported days over local ones and syncs them. Returns how many were imported. */
  importDays(raw: unknown): number {
    const src = Array.isArray(raw)
      ? raw
      : raw && typeof raw === 'object'
        ? Object.values((raw as any).days ?? raw)
        : [];
    const incoming = src.map((v) => normalizeDay(v)).filter((d): d is Day => !!d);
    if (!incoming.length) return 0;
    const split = (raw as any)?.activeSplit;
    if (isSplitId(split)) this.setActiveSplit(split);
    const notes = cleanNotes((raw as any)?.notes);
    if (Object.keys(notes).length) {
      this.notes.update((all) => ({ ...all, ...notes }));
      this.notesDirty = true;
      this.saveNotes();
      this.pushNotes();
    }
    this.days.update((all) => {
      const next = { ...all };
      incoming.forEach((d) => (next[d.date] = d));
      return next;
    });
    write(DAYS_KEY, this.days());
    incoming.forEach((d) => this.markDirty(d.date));
    return incoming.length;
  }

  exportJson(): string {
    return JSON.stringify(
      {
        app: 'tracker',
        version: 2,
        exportedAt: new Date().toISOString(),
        activeSplit: this.activeSplitId(),
        notes: this.notes(),
        days: this.days(),
      },
      null,
      2,
    );
  }

  setActiveSplit(id: string) {
    if (!isSplitId(id) || id === this.activeSplitId()) return;
    this.activeSplitId.set(id);
    this.prefsDirty = true;
    this.savePrefs();
    this.pushPrefs();
  }

  /** Sets or (with empty text) removes the note on one exercise slot. */
  setNote(key: string, text: string) {
    if (!NOTE_KEY.test(key)) return;
    const value = text.trim().slice(0, NOTE_MAX);
    if ((this.notes()[key] ?? '') === value) return;
    this.notes.update((all) => {
      const next = { ...all };
      if (value) next[key] = value;
      else delete next[key];
      return next;
    });
    this.notesDirty = true;
    this.saveNotes();
    this.pushNotes();
  }

  private saveNotes() {
    write(NOTES_KEY, { notes: this.notes(), dirty: this.notesDirty });
  }

  private async pushNotes(): Promise<boolean> {
    if (!this.notesDirty) return true;
    if (!this.settings.configured()) {
      this.sync.set('local');
      return false;
    }
    const sent = this.notes();
    try {
      await this.request(this.api.putNotes({ notes: sent }));
      if (this.notes() === sent) {
        this.notesDirty = false;
        this.saveNotes();
      }
      this.succeeded();
      return true;
    } catch (e) {
      this.failed(e);
      return false;
    }
  }

  private savePrefs() {
    write(PREFS_KEY, { activeSplit: this.activeSplitId(), dirty: this.prefsDirty });
  }

  private async pushPrefs(): Promise<boolean> {
    if (!this.prefsDirty) return true;
    if (!this.settings.configured()) {
      this.sync.set('local');
      return false;
    }
    const sent = this.activeSplitId();
    try {
      await this.request(this.api.putPrefs({ activeSplit: sent }));
      if (this.activeSplitId() === sent) {
        this.prefsDirty = false;
        this.savePrefs();
      }
      this.succeeded();
      return true;
    } catch (e) {
      this.failed(e);
      return false;
    }
  }

  /* ---------- sync ---------- */
  private markDirty(s: string) {
    this.dirty[s] = (this.dirty[s] ?? 0) + 1;
    this.saveDirty();
    clearTimeout(this.timers.get(s));
    this.timers.set(
      s,
      setTimeout(() => this.flush(s), DEBOUNCE_MS),
    );
  }

  private saveDirty() {
    write(DIRTY_KEY, this.dirty);
    this.pending.set(Object.keys(this.dirty).length);
  }

  /** PUTs one day; calls for the same day run one after another. Resolves true on success. */
  private flush(s: string): Promise<boolean> {
    const run = (this.chains.get(s) ?? Promise.resolve(true)).then(async () => {
      const ver = this.dirty[s];
      if (ver === undefined) return true;
      if (!this.settings.configured()) {
        this.sync.set('local');
        return false;
      }
      try {
        await this.request(this.api.put(this.day(s)));
        if (this.dirty[s] === ver) {
          delete this.dirty[s];
          this.saveDirty();
        }
        this.succeeded();
        return true;
      } catch (e) {
        this.failed(e);
        return false;
      }
    });
    this.chains.set(s, run);
    return run;
  }

  /** Pushes pending days, then pulls everything from the server. Safe to call often. */
  syncAll(): Promise<void> {
    if (!this.settings.configured()) {
      this.sync.set('local');
      return Promise.resolve();
    }
    this.syncing ??= this.doSync().finally(() => (this.syncing = null));
    return this.syncing;
  }

  private async doSync() {
    this.sync.set('syncing');
    const pushed = await Promise.all([
      ...Object.keys(this.dirty).map((s) => this.flush(s)),
      this.pushPrefs(),
      this.pushNotes(),
    ]);
    if (pushed.includes(false)) return;
    let server: Day[];
    try {
      const prefs = await this.request(this.api.getPrefs());
      if (!this.prefsDirty && isSplitId(prefs?.activeSplit)) {
        this.activeSplitId.set(prefs.activeSplit);
        this.savePrefs();
      }
      const notes = await this.request(this.api.getNotes());
      if (!this.notesDirty) {
        this.notes.set(cleanNotes(notes?.notes));
        this.saveNotes();
      }
      server = await this.request(this.api.list());
    } catch (e) {
      this.failed(e);
      return;
    }
    const remote = new Map<string, Day>();
    server.forEach((raw) => {
      const d = normalizeDay(raw);
      if (d) remote.set(d.date, d);
    });
    this.days.update((all) => {
      const next = { ...all };
      remote.forEach((d, k) => {
        if (this.dirty[k] === undefined) next[k] = d;
      });
      return next;
    });
    write(DAYS_KEY, this.days());
    // Days that only exist on this device (logged before the server was set up) get pushed.
    for (const [k, d] of Object.entries(this.days())) {
      if (!remote.has(k) && this.dirty[k] === undefined && hasData(d)) this.markDirty(k);
    }
    this.succeeded();
  }

  /** Runs a request, flagging "waking" if the free-tier server is slow to answer. */
  private async request<T>(obs: Observable<T>): Promise<T> {
    const slow = setTimeout(() => this.sync.set('waking'), WAKING_AFTER_MS);
    try {
      return await firstValueFrom(obs.pipe(timeout(REQUEST_TIMEOUT_MS)));
    } finally {
      clearTimeout(slow);
    }
  }

  private succeeded() {
    this.lastSynced.set(new Date());
    this.sync.set(Object.keys(this.dirty).length ? 'syncing' : 'synced');
  }

  private failed(e: unknown) {
    const status = e instanceof HttpErrorResponse ? e.status : 0;
    this.sync.set(status === 401 ? 'unauthorized' : status === 0 ? 'offline' : 'error');
    if (status === 401) this.auth.expire(); // back to the sign-in screen; unsynced days stay queued
    if (status !== 401 && !this.retryTimer) {
      this.retryTimer = setTimeout(() => {
        this.retryTimer = null;
        this.syncAll();
      }, RETRY_MS);
    }
  }
}
