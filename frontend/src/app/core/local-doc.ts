import { signal, WritableSignal } from '@angular/core';
import { readJson, writeJson } from './browser';

/**
 * A small value (the active split, the notes, the extras) kept on this device and synced to the server as a
 * whole (PUT replaces it). Edits mark it dirty until the server confirms them; while dirty, the server's copy
 * doesn't overwrite it.
 */
export class LocalDoc<T> {
  readonly value: WritableSignal<T>;
  dirty: boolean;

  constructor(
    private readonly key: string,
    private readonly field: string,
    private readonly clean: (raw: unknown) => T,
  ) {
    const stored = readJson<Record<string, unknown>>(this.key, {});
    this.value = signal(clean(stored[field]));
    this.dirty = !!stored['dirty'];
  }

  /** A local edit: shown at once, pushed later. */
  change(next: T) {
    this.value.set(next);
    this.dirty = true;
    this.save();
  }

  /** Takes the server's copy unless there are local edits it hasn't confirmed yet. */
  pull(raw: unknown) {
    if (this.dirty) return;
    this.value.set(this.clean(raw));
    this.save();
  }

  /** The server stored `sent`; clean unless it was edited again meanwhile. */
  confirm(sent: T) {
    if (this.value() !== sent) return;
    this.dirty = false;
    this.save();
  }

  private save() {
    writeJson(this.key, { [this.field]: this.value(), dirty: this.dirty });
  }
}
