import { HttpErrorResponse } from '@angular/common/http';
import { computed, DestroyRef, inject, Injectable, signal } from '@angular/core';
import { firstValueFrom, Observable, timeout } from 'rxjs';
import { Adaptive, adaptiveTarget, isKcalMode, KcalMode, targetOn } from './adaptive';
import { ApiService } from './api.service';
import { AuthService } from './auth.service';
import { backupJson, parseBackup } from './backup';
import { readJson, STORAGE, writeJson } from './browser';
import {
  activeCustomWorkouts,
  BuiltKind,
  BuiltWorkouts,
  CUSTOM_MAX,
  CUSTOM_NAME_MAX,
  CUSTOM_SPLIT,
  cleanCustomWorkouts,
  CustomWorkout,
  customSplit,
  customWorkoutId,
  FIRST_DAY,
  ID_PREFIX,
  isActiveSplitId,
  OWN_SPLIT,
  ownSplit,
} from './custom-workouts';
import { addDays, todayStr } from './dates';
import { Day, Days, emptyDay, Food, hasData, normalizeDay } from './day.model';
import {
  cleanExtras,
  cleanNote,
  cleanNotes,
  EXTRA_MAX,
  ExtraExercise,
  isNoteKey,
  workoutKey,
} from './exercises';
import { LocalDoc } from './local-doc';
import { cleanMeals, MEALS_MAX, newMeal, SavedMeal } from './meals';
import { Target } from './plan';
import { SettingsService } from './settings.service';
import { DEFAULT_SPLIT, findSplit, Split } from './splits';

export type SyncState =
  'local' | 'syncing' | 'waking' | 'synced' | 'offline' | 'unauthorized' | 'error';

const DEBOUNCE_MS = 600;
const WAKING_AFTER_MS = 3000;
const REQUEST_TIMEOUT_MS = 90_000; // Render's free tier can take ~1 min to wake
const RETRY_MS = 30_000;
/** How often to check whether midnight has passed while the app stays open. */
const DAY_CHECK_MS = 60_000;
const UNAUTHORIZED = 401;
/** HttpClient's status when there was no response at all. */
const NO_RESPONSE = 0;

/** The sync state after a failed request with this HTTP status. */
function syncStateFor(status: number): SyncState {
  if (status === UNAUTHORIZED) return 'unauthorized';
  if (status === NO_RESPONSE) return 'offline';
  return 'error';
}

function loadDays(): Days {
  const raw = readJson<Record<string, unknown>>(STORAGE.days, {});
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
  /** Today's date; moves on at midnight while the app is open. */
  readonly today = signal(todayStr());
  /** The date on screen. */
  readonly cur = signal(this.today());
  readonly sync = signal<SyncState>('local');
  readonly lastSynced = signal<Date | null>(null);

  /** date -> edit counter; a PUT only clears the flag if no newer edit happened meanwhile. */
  private readonly dirty: Record<string, number> = readJson(STORAGE.dirty, {});
  readonly pending = signal(Object.keys(this.dirty).length);
  private readonly timers = new Map<string, ReturnType<typeof setTimeout>>();
  private readonly chains = new Map<string, Promise<boolean>>();
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private syncing: Promise<void> | null = null;

  /** Active workout split. Changed locally first, pushed when the server is reachable. */
  private readonly splitDoc = new LocalDoc(STORAGE.prefs, 'activeSplit', (raw) =>
    isActiveSplitId(raw) ? raw : DEFAULT_SPLIT,
  );
  readonly activeSplitId = this.splitDoc.value.asReadonly();
  readonly activeSplit = computed(() => this.splitFor(this.activeSplitId()));

  /** How the daily kcal target is set: the plan's numbers or the adaptive estimate. */
  private readonly kcalModeDoc = new LocalDoc<KcalMode>(STORAGE.kcalMode, 'kcalMode', (raw) =>
    isKcalMode(raw) ? raw : 'plan',
  );
  readonly kcalMode = this.kcalModeDoc.value.asReadonly();
  /** The adaptive estimate as of today (also shown in plan mode, as a second opinion). */
  readonly adaptive = computed<Adaptive>(() => adaptiveTarget(this.days(), this.today()));

  /** Standing notes on exercises ("split/workout/slot" -> text). */
  private readonly notesDoc = new LocalDoc(STORAGE.notes, 'notes', cleanNotes);
  readonly notes = this.notesDoc.value.asReadonly();

  /** Exercises you added to a split's workout ("split/workout" -> extras). */
  private readonly extrasDoc = new LocalDoc(STORAGE.extras, 'extras', cleanExtras);
  readonly extras = this.extrasDoc.value.asReadonly();

  /** Workouts you built yourself: free ones (the "custom" split) and the days of your own split ("mysplit"). */
  private readonly builtDocs: Record<BuiltKind, LocalDoc<CustomWorkout[]>> = {
    free: new LocalDoc(STORAGE.customWorkouts, 'workouts', cleanCustomWorkouts),
    splitDay: new LocalDoc(STORAGE.splitDays, 'workouts', cleanCustomWorkouts),
  };
  readonly customWorkouts = this.builtDocs.free.value.asReadonly();
  readonly splitDays = this.builtDocs.splitDay.value.asReadonly();

  /** Meals you saved to log again in one tap. */
  private readonly mealsDoc = new LocalDoc(STORAGE.meals, 'meals', cleanMeals);
  readonly meals = this.mealsDoc.value.asReadonly();
  readonly built = computed<BuiltWorkouts>(() => ({
    free: this.customWorkouts(),
    splitDay: this.splitDays(),
  }));

  readonly curDay = computed(() => this.days()[this.cur()] ?? emptyDay(this.cur()));
  readonly isToday = computed(() => this.cur() === this.today());

  constructor() {
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      this.refreshToday();
      this.syncAll();
    };
    const onOnline = () => this.syncAll();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onOnline);
    const dayCheck = setInterval(() => this.refreshToday(), DAY_CHECK_MS);
    inject(DestroyRef).onDestroy(() => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onOnline);
      clearInterval(dayCheck);
      this.timers.forEach(clearTimeout);
      if (this.retryTimer) clearTimeout(this.retryTimer);
    });
    this.syncAll();
  }

  /* ---------- navigation ---------- */
  /** Moves the date on screen by `n` days. */
  shift(n: number) {
    this.cur.update((s) => addDays(s, n));
  }

  goToday() {
    this.refreshToday();
    this.cur.set(this.today());
  }

  /** After midnight: today moves on, and so does the screen if it was showing today. */
  private refreshToday() {
    const now = todayStr();
    const was = this.today();
    if (now === was) return;
    if (this.cur() === was) this.cur.set(now);
    this.today.set(now);
  }

  /* ---------- edits ---------- */
  /** The stored day, or an empty one. */
  day(s: string): Day {
    return this.days()[s] ?? emptyDay(s);
  }

  /** Applies `fn` to a copy of the day, stores it locally and queues it for the server. */
  update(s: string, fn: (d: Day) => void) {
    const d = structuredClone(this.day(s));
    fn(d);
    this.days.update((all) => ({ ...all, [s]: d }));
    writeJson(STORAGE.days, this.days());
    this.markDirty(s);
  }

  /** Merges a backup file over local data and syncs it. Returns how many days were imported. */
  importDays(raw: unknown): number {
    const backup = parseBackup(raw);
    if (!backup.days.length) return 0;
    if (backup.activeSplit) this.setActiveSplit(backup.activeSplit);
    if (Object.keys(backup.notes).length) {
      this.notesDoc.change({ ...this.notes(), ...backup.notes });
      this.pushNotes();
    }
    if (Object.keys(backup.extras).length) {
      this.extrasDoc.change({ ...this.extras(), ...backup.extras });
      this.pushExtras();
    }
    this.importBuilt('free', backup.customWorkouts);
    this.importBuilt('splitDay', backup.splitDays);
    this.importMeals(backup.meals);
    this.days.update((all) => {
      const next = { ...all };
      backup.days.forEach((d) => (next[d.date] = d));
      return next;
    });
    writeJson(STORAGE.days, this.days());
    backup.days.forEach((d) => this.markDirty(d.date));
    return backup.days.length;
  }

  /** Everything, as a backup file's JSON. */
  exportJson(): string {
    const data = {
      activeSplit: this.activeSplitId(),
      notes: this.notes(),
      extras: this.extras(),
      customWorkouts: this.customWorkouts(),
      splitDays: this.splitDays(),
      meals: this.meals(),
      days: this.days(),
    };
    return backupJson(data, new Date());
  }

  /** Makes a split the active one, here and on the server. Your own split starts with one empty day. */
  setActiveSplit(id: string) {
    if (!isActiveSplitId(id) || id === this.activeSplitId()) return;
    if (id === OWN_SPLIT && !activeCustomWorkouts(this.splitDays()).length) {
      this.createWorkout('splitDay', FIRST_DAY);
    }
    this.splitDoc.change(id);
    this.pushSplit();
  }

  /** The targets for a date, by the chosen kcal mode. */
  target(date: string): Target {
    return targetOn(date, this.today(), this.kcalMode(), this.adaptive());
  }

  setKcalMode(mode: KcalMode) {
    if (mode === this.kcalMode()) return;
    this.kcalModeDoc.change(mode);
    this.pushKcalMode();
  }

  /** Sets or (with empty text) removes the note on one exercise slot. */
  setNote(key: string, text: string) {
    if (!isNoteKey(key)) return;
    const value = cleanNote(text);
    if ((this.notes()[key] ?? '') === value) return;
    const next = { ...this.notes() };
    if (value) next[key] = value;
    else delete next[key];
    this.notesDoc.change(next);
    this.pushNotes();
  }

  /** Adds an exercise to a split's workout. Returns false if it's already there or the workout is full. */
  addExtra(split: string, workout: string, extra: ExtraExercise): boolean {
    const key = workoutKey(split, workout);
    const list = this.extras()[key] ?? [];
    const next = cleanExtras({ [key]: [...list, extra] })[key] ?? [];
    if (
      list.length >= EXTRA_MAX ||
      list.some((x) => x.id === extra.id) ||
      next.length === list.length
    ) {
      return false;
    }
    this.extrasDoc.change({ ...this.extras(), [key]: next });
    this.pushExtras();
    return true;
  }

  /** Removes an added exercise from a split's workout. Its logged sets stay in your history. */
  removeExtra(split: string, workout: string, exerciseId: string) {
    const key = workoutKey(split, workout);
    const next = { ...this.extras() };
    const list = (next[key] ?? []).filter((x) => x.id !== exerciseId);
    if (list.length) next[key] = list;
    else delete next[key];
    this.extrasDoc.change(next);
    this.pushExtras();
  }

  /**
   * A split by id, your free workouts ("custom") and your own split ("mysplit") included; `keep`: a workout id
   * a day logged (see customSplit).
   */
  splitFor(id: string, keep?: string): Split {
    if (id === CUSTOM_SPLIT) return customSplit(this.customWorkouts(), keep);
    if (id === OWN_SPLIT) return ownSplit(this.splitDays(), keep);
    return findSplit(id);
  }

  /**
   * Makes a new, empty free workout or day of your split. Returns its id, or null without a name or when the
   * list is full.
   */
  createWorkout(kind: BuiltKind, name: string): string | null {
    const clean = name.trim().slice(0, CUSTOM_NAME_MAX);
    const list = this.builtDocs[kind].value();
    if (!clean || list.length >= CUSTOM_MAX) return null;
    const taken = new Set([...this.customWorkouts(), ...this.splitDays()].map((w) => w.id));
    const id = customWorkoutId(clean, taken, ID_PREFIX[kind]);
    this.changeBuilt(kind, [...list, { id, name: clean }]);
    return id;
  }

  /** Renames a workout you built; an empty name is ignored. */
  renameWorkout(kind: BuiltKind, id: string, name: string) {
    const clean = name.trim().slice(0, CUSTOM_NAME_MAX);
    if (!clean) return;
    const list = this.builtDocs[kind].value();
    this.changeBuilt(
      kind,
      list.map((w) => (w.id === id ? { ...w, name: clean } : w)),
    );
  }

  /** Hides a workout you built. Days that logged it keep its name and sets. */
  archiveWorkout(kind: BuiltKind, id: string) {
    const list = this.builtDocs[kind].value();
    this.changeBuilt(
      kind,
      list.map((w): CustomWorkout => (w.id === id ? { ...w, archived: true } : w)),
    );
  }

  /** Merges workouts from a backup over the list: the backup wins for ids in both. */
  private importBuilt(kind: BuiltKind, incoming: CustomWorkout[]) {
    if (!incoming.length) return;
    const ids = new Set(incoming.map((w) => w.id));
    const kept = this.builtDocs[kind].value().filter((w) => !ids.has(w.id));
    this.changeBuilt(kind, cleanCustomWorkouts([...kept, ...incoming]));
  }

  private changeBuilt(kind: BuiltKind, next: CustomWorkout[]) {
    this.builtDocs[kind].change(next);
    this.pushBuilt(kind);
  }

  /* ---------- saved meals ---------- */
  /** Saves foods as a meal; false when there's nothing to save or no room. */
  saveMeal(name: string, foods: Food[]): boolean {
    const meal = newMeal(name, foods, this.meals());
    if (!meal) return false;
    this.mealsDoc.change([...this.meals(), meal]);
    this.pushMeals();
    return true;
  }

  deleteMeal(id: string) {
    this.mealsDoc.change(this.meals().filter((m) => m.id !== id));
    this.pushMeals();
  }

  /** Adds a backup's meals, replacing ones with the same id. */
  private importMeals(incoming: SavedMeal[]) {
    if (!incoming.length) return;
    const ids = new Set(incoming.map((m) => m.id));
    const kept = this.meals().filter((m) => !ids.has(m.id));
    this.mealsDoc.change([...kept, ...incoming].slice(0, MEALS_MAX));
    this.pushMeals();
  }

  private pushMeals() {
    return this.pushDoc(this.mealsDoc, (meals) => this.api.putMeals({ meals }));
  }

  private pushBuilt(kind: BuiltKind) {
    return this.pushDoc(this.builtDocs[kind], (workouts) => this.api.putBuilt(kind, { workouts }));
  }

  private pushSplit() {
    return this.pushDoc(this.splitDoc, (activeSplit) => this.api.putPrefs({ activeSplit }));
  }

  private pushKcalMode() {
    return this.pushDoc(this.kcalModeDoc, (kcalMode) => this.api.putPrefs({ kcalMode }));
  }

  private pushNotes() {
    return this.pushDoc(this.notesDoc, (notes) => this.api.putNotes({ notes }));
  }

  private pushExtras() {
    return this.pushDoc(this.extrasDoc, (extras) => this.api.putExtras({ extras }));
  }

  /** PUTs a synced document if it has local edits. Resolves true when it's in step with the server. */
  private async pushDoc<T>(
    doc: LocalDoc<T>,
    put: (value: T) => Observable<unknown>,
  ): Promise<boolean> {
    if (!doc.dirty) return true;
    if (!this.settings.configured()) {
      this.sync.set('local');
      return false;
    }
    const sent = doc.value();
    try {
      await this.request(put(sent));
      doc.confirm(sent);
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
    writeJson(STORAGE.dirty, this.dirty);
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
      this.pushSplit(),
      this.pushKcalMode(),
      this.pushNotes(),
      this.pushExtras(),
      this.pushBuilt('free'),
      this.pushBuilt('splitDay'),
      this.pushMeals(),
    ]);
    if (pushed.includes(false)) return;
    let server: Day[];
    try {
      const [prefs, notes, extras, free, splitDays, meals, days] = await Promise.all([
        this.request(this.api.getPrefs()),
        this.request(this.api.getNotes()),
        this.request(this.api.getExtras()),
        this.request(this.api.getBuilt('free')),
        this.request(this.api.getBuilt('splitDay')),
        this.request(this.api.getMeals()),
        this.request(this.api.list()),
      ]);
      // No split chosen on the server yet: keep this device's.
      if (isActiveSplitId(prefs?.activeSplit)) this.splitDoc.pull(prefs.activeSplit);
      if (isKcalMode(prefs?.kcalMode)) this.kcalModeDoc.pull(prefs.kcalMode);
      this.notesDoc.pull(notes?.notes);
      this.extrasDoc.pull(extras?.extras);
      this.builtDocs.free.pull(free?.workouts);
      this.builtDocs.splitDay.pull(splitDays?.workouts);
      this.mealsDoc.pull(meals?.meals);
      server = days;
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
    writeJson(STORAGE.days, this.days());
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
    const status = e instanceof HttpErrorResponse ? e.status : NO_RESPONSE;
    this.sync.set(syncStateFor(status));
    if (status === UNAUTHORIZED) {
      this.auth.expire(); // back to the sign-in screen; unsynced days stay queued
      return;
    }
    if (!this.retryTimer) {
      this.retryTimer = setTimeout(() => {
        this.retryTimer = null;
        this.syncAll();
      }, RETRY_MS);
    }
  }
}
