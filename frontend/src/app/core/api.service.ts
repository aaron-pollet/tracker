import { HttpClient, HttpInterceptorFn } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import type { PhotoInfo, Pose } from './body';
import type { BuiltKind, CustomWorkout } from './custom-workouts';
import { Day } from './day.model';
import type { ExtraExercise } from './exercises';
import type { SavedMeal } from './meals';
import type { HealthStatus } from './health-import';
import type { Reminders } from './reminders';
import { SettingsService } from './settings.service';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly settings = inject(SettingsService);

  private url(path: string) {
    return this.settings.apiUrl() + path;
  }

  list(): Observable<Day[]> {
    return this.http.get<Day[]>(this.url('/api/days'));
  }

  put(day: Day): Observable<Day> {
    return this.http.put<Day>(this.url(`/api/days/${day.date}`), day);
  }

  getPrefs(): Observable<Prefs> {
    return this.http.get<Prefs>(this.url('/api/settings'));
  }

  putPrefs(prefs: Prefs): Observable<Prefs> {
    return this.http.put<Prefs>(this.url('/api/settings'), prefs);
  }

  getNotes(): Observable<Notes> {
    return this.http.get<Notes>(this.url('/api/notes'));
  }

  getExtras(): Observable<Extras> {
    return this.http.get<Extras>(this.url('/api/extras'));
  }

  /** Replaces all added exercises on the server. */
  putExtras(extras: Extras): Observable<Extras> {
    return this.http.put<Extras>(this.url('/api/extras'), extras);
  }

  /** Your free workouts, or the days of your own split. */
  getBuilt(kind: BuiltKind): Observable<CustomWorkouts> {
    return this.http.get<CustomWorkouts>(this.url(BUILT_PATH[kind]));
  }

  /** Replaces that whole list on the server. */
  putBuilt(kind: BuiltKind, workouts: CustomWorkouts): Observable<CustomWorkouts> {
    return this.http.put<CustomWorkouts>(this.url(BUILT_PATH[kind]), workouts);
  }

  /** The server's public key for push; empty when the server has no push keys. */
  pushKey(): Observable<{ publicKey: string }> {
    return this.http.get<{ publicKey: string }>(this.url('/api/push/key'));
  }

  /** Registers this phone for push (`appUrl` is opened when a notification is tapped). */
  subscribePush(sub: PushSubscriptionJSON, appUrl: string): Observable<void> {
    return this.http.put<void>(this.url('/api/push/subscription'), { ...sub, appUrl });
  }

  unsubscribePush(endpoint: string): Observable<void> {
    return this.http.delete<void>(this.url('/api/push/subscription'), { body: { endpoint } });
  }

  /** Sends a test notification to every registered phone. */
  testPush(): Observable<{ sent: number }> {
    return this.http.post<{ sent: number }>(this.url('/api/push/test'), {});
  }

  getReminders(): Observable<Reminders> {
    return this.http.get<Reminders>(this.url('/api/reminders'));
  }

  putReminders(r: Reminders): Observable<Reminders> {
    return this.http.put<Reminders>(this.url('/api/reminders'), r);
  }

  /** Whether the Apple Health Shortcut has a key, and its last import. */
  getHealth(): Observable<HealthStatus> {
    return this.http.get<HealthStatus>(this.url('/api/health'));
  }

  /** A new key for the Shortcut (shown once); the old one stops working. */
  newHealthKey(): Observable<{ key: string }> {
    return this.http.post<{ key: string }>(this.url('/api/health/key'), {});
  }

  revokeHealthKey(): Observable<void> {
    return this.http.delete<void>(this.url('/api/health/key'));
  }

  /** Where the Shortcut sends its numbers (outside /api: it signs in with its key instead). */
  healthImportUrl(): string {
    return this.url('/import/health');
  }

  getMeals(): Observable<Meals> {
    return this.http.get<Meals>(this.url('/api/meals'));
  }

  /** Replaces all saved meals on the server. */
  putMeals(meals: Meals): Observable<Meals> {
    return this.http.put<Meals>(this.url('/api/meals'), meals);
  }

  /** Your progress photos (details only), newest first. */
  listPhotos(): Observable<PhotoInfo[]> {
    return this.http.get<PhotoInfo[]>(this.url('/api/photos'));
  }

  /** One photo's image. */
  photo(id: string): Observable<Blob> {
    return this.http.get(this.url(`/api/photos/${encodeURIComponent(id)}`), {
      responseType: 'blob',
    });
  }

  addPhoto(image: Blob, date: string, pose: Pose): Observable<PhotoInfo> {
    const form = new FormData();
    form.append('file', image, 'photo.jpg');
    form.append('date', date);
    form.append('pose', pose);
    return this.http.post<PhotoInfo>(this.url('/api/photos'), form);
  }

  deletePhoto(id: string): Observable<void> {
    return this.http.delete<void>(this.url(`/api/photos/${encodeURIComponent(id)}`));
  }

  /** Replaces all notes on the server. */
  putNotes(notes: Notes): Observable<Notes> {
    return this.http.put<Notes>(this.url('/api/notes'), notes);
  }
}

/** Synced app preferences; mirrors the backend's SettingsDto. A field left out is not changed. */
export interface Prefs {
  activeSplit?: string | null;
  kcalMode?: string | null;
}

/** Standing notes on exercises, keyed "split/workout/slot"; mirrors the backend's NotesDto. */
export interface Notes {
  notes: Record<string, string>;
}

/** Exercises added to a split's workout, keyed "split/workout"; mirrors the backend's ExtrasDto. */
export interface Extras {
  extras: Record<string, ExtraExercise[]>;
}

/** Your saved meals; mirrors the backend's MealsDto. */
export interface Meals {
  meals: SavedMeal[];
}

/** Where each list of workouts you built lives. */
const BUILT_PATH: Record<BuiltKind, string> = {
  free: '/api/custom-workouts',
  splitDay: '/api/split-days',
};

/** Workouts you built yourself, in order; mirrors the backend's CustomWorkoutsDto. */
export interface CustomWorkouts {
  workouts: CustomWorkout[];
}

/** Adds the session token, but only to requests aimed at our own backend. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const settings = inject(SettingsService);
  const base = settings.apiUrl();
  if (base && settings.token() && req.url.startsWith(base + '/api/')) {
    req = req.clone({ setHeaders: { Authorization: `Bearer ${settings.token()}` } });
  }
  return next(req);
};
