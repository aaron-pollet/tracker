import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { authInterceptor } from './api.service';
import { AuthService, FALLBACK_TOKEN } from './auth.service';
import { emptyDay } from './day.model';
import { TrackerStore } from './tracker.store';

const API = 'https://api.test';
/** v1.<base64url("me:<far future>")>.<sig>: the client only reads the login and expiry. */
const SESSION = 'v1.' + btoa('me:9999999999').replace(/=+$/, '') + '.sig';

function setup(local: Record<string, unknown> = {}, dirty: Record<string, number> = {}) {
  localStorage.clear();
  localStorage.setItem('tracker-settings-v1', JSON.stringify({ apiUrl: API }));
  localStorage.setItem('tracker-auth-v1', JSON.stringify({ token: SESSION }));
  localStorage.setItem('tracker-days-v1', JSON.stringify(local));
  localStorage.setItem('tracker-dirty-v1', JSON.stringify(dirty));
  TestBed.configureTestingModule({
    providers: [provideHttpClient(withInterceptors([authInterceptor])), provideHttpClientTesting()],
  });
  const store = TestBed.inject(TrackerStore);
  const http = TestBed.inject(HttpTestingController);
  return { store, http };
}

/** Waits for the store's promise chain to issue the next request. */
const expectReq = (http: HttpTestingController, method: string, url: string) =>
  vi.waitFor(() => http.expectOne((r) => r.method === method && r.url === url), { timeout: 2000 });

afterEach(() => {
  TestBed.inject(HttpTestingController).verify();
  localStorage.clear();
});

describe('TrackerStore sync', () => {
  it('pulls server days and sends the bearer token', async () => {
    const { store, http } = setup();
    (await expectReq(http, 'GET', `${API}/api/settings`)).flush({ activeSplit: null });
    (await expectReq(http, 'GET', `${API}/api/notes`)).flush({ notes: {} });
    (await expectReq(http, 'GET', `${API}/api/extras`)).flush({ extras: {} });
    (await expectReq(http, 'GET', `${API}/api/custom-workouts`)).flush({ workouts: [] });
    (await expectReq(http, 'GET', `${API}/api/split-days`)).flush({ workouts: [] });
    (await expectReq(http, 'GET', `${API}/api/meals`)).flush({ meals: [] });
    const req = await expectReq(http, 'GET', `${API}/api/days`);
    expect(req.request.headers.get('Authorization')).toBe(`Bearer ${SESSION}`);
    req.flush([{ ...emptyDay('2026-12-07'), weight: 104.2 }]);

    await vi.waitFor(() => expect(store.sync()).toBe('synced'));
    expect(store.days()['2026-12-07'].weight).toBe(104.2);
    expect(JSON.parse(localStorage.getItem('tracker-days-v1')!)['2026-12-07'].weight).toBe(104.2);
  });

  it('pushes unsynced local edits before pulling, so the server cannot overwrite them', async () => {
    const local = { ...emptyDay('2026-12-08'), weight: 103.9 };
    const { store, http } = setup({ '2026-12-08': local }, { '2026-12-08': 1 });

    const put = await expectReq(http, 'PUT', `${API}/api/days/2026-12-08`);
    expect(put.request.body.weight).toBe(103.9);
    put.flush(local);

    (await expectReq(http, 'GET', `${API}/api/settings`)).flush({ activeSplit: null });

    (await expectReq(http, 'GET', `${API}/api/notes`)).flush({ notes: {} });

    (await expectReq(http, 'GET', `${API}/api/extras`)).flush({ extras: {} });
    (await expectReq(http, 'GET', `${API}/api/custom-workouts`)).flush({ workouts: [] });
    (await expectReq(http, 'GET', `${API}/api/split-days`)).flush({ workouts: [] });
    (await expectReq(http, 'GET', `${API}/api/meals`)).flush({ meals: [] });
    const get = await expectReq(http, 'GET', `${API}/api/days`);
    get.flush([local]);
    await vi.waitFor(() => expect(store.sync()).toBe('synced'));
    expect(store.pending()).toBe(0);
    expect(JSON.parse(localStorage.getItem('tracker-dirty-v1')!)).toEqual({});
  });

  it('keeps edits queued when offline and marks local-only days for upload', async () => {
    const onlyHere = { ...emptyDay('2026-12-09'), tennis: true };
    const { store, http } = setup({ '2026-12-09': onlyHere });

    (await expectReq(http, 'GET', `${API}/api/settings`)).flush({ activeSplit: null });

    (await expectReq(http, 'GET', `${API}/api/notes`)).flush({ notes: {} });

    (await expectReq(http, 'GET', `${API}/api/extras`)).flush({ extras: {} });
    (await expectReq(http, 'GET', `${API}/api/custom-workouts`)).flush({ workouts: [] });
    (await expectReq(http, 'GET', `${API}/api/split-days`)).flush({ workouts: [] });
    (await expectReq(http, 'GET', `${API}/api/meals`)).flush({ meals: [] });
    (await expectReq(http, 'GET', `${API}/api/days`)).flush([]);
    // the server didn't have this day, so it is pushed
    const put = await expectReq(http, 'PUT', `${API}/api/days/2026-12-09`);
    put.error(new ProgressEvent('error'), { status: 0 });

    await vi.waitFor(() => expect(store.sync()).toBe('offline'));
    expect(store.pending()).toBe(1);
    expect(store.days()['2026-12-09'].tennis).toBe(true);
  });

  it('signs out when the server rejects the session, keeping unsynced days', async () => {
    const { store, http } = setup({}, { '2026-12-09': 1 });
    (await expectReq(http, 'PUT', `${API}/api/days/2026-12-09`)).flush(null, {
      status: 401,
      statusText: 'Unauthorized',
    });
    await vi.waitFor(() => expect(store.sync()).toBe('unauthorized'));
    const auth = TestBed.inject(AuthService);
    expect(auth.signedIn()).toBe(false);
    expect(auth.error()).toBe('expired');
    expect(localStorage.getItem('tracker-auth-v1')).toBeNull();
    expect(JSON.parse(localStorage.getItem('tracker-dirty-v1')!)).toEqual({ '2026-12-09': 1 });
  });

  it('takes the active split from the server and pushes local changes to it', async () => {
    const { store, http } = setup();
    (await expectReq(http, 'GET', `${API}/api/settings`)).flush({ activeSplit: 'apollonian' });
    (await expectReq(http, 'GET', `${API}/api/notes`)).flush({ notes: {} });
    (await expectReq(http, 'GET', `${API}/api/extras`)).flush({ extras: {} });
    (await expectReq(http, 'GET', `${API}/api/custom-workouts`)).flush({ workouts: [] });
    (await expectReq(http, 'GET', `${API}/api/split-days`)).flush({ workouts: [] });
    (await expectReq(http, 'GET', `${API}/api/meals`)).flush({ meals: [] });
    (await expectReq(http, 'GET', `${API}/api/days`)).flush([]);
    await vi.waitFor(() => expect(store.sync()).toBe('synced'));
    expect(store.activeSplit().name).toBe('Apollonian');

    store.setActiveSplit('fullbody');
    const put = await expectReq(http, 'PUT', `${API}/api/settings`);
    expect(put.request.body).toEqual({ activeSplit: 'fullbody' });
    put.flush({ activeSplit: 'fullbody' });
    await vi.waitFor(() =>
      expect(JSON.parse(localStorage.getItem('tracker-prefs-v1')!).dirty).toBe(false),
    );

    store.setActiveSplit('nonsense');
    expect(store.activeSplitId()).toBe('fullbody');
  });

  it('imports a backup file and queues the days', async () => {
    const { store, http } = setup();
    (await expectReq(http, 'GET', `${API}/api/settings`)).flush({ activeSplit: null });
    (await expectReq(http, 'GET', `${API}/api/notes`)).flush({ notes: {} });
    (await expectReq(http, 'GET', `${API}/api/extras`)).flush({ extras: {} });
    (await expectReq(http, 'GET', `${API}/api/custom-workouts`)).flush({ workouts: [] });
    (await expectReq(http, 'GET', `${API}/api/split-days`)).flush({ workouts: [] });
    (await expectReq(http, 'GET', `${API}/api/meals`)).flush({ meals: [] });
    (await expectReq(http, 'GET', `${API}/api/days`)).flush([]);
    await vi.waitFor(() => expect(store.sync()).toBe('synced'));

    const n = store.importDays({
      days: { '2026-12-10': { date: '2026-12-10', weight: 103 }, junk: { date: 'x' } },
    });
    expect(n).toBe(1);
    expect(store.pending()).toBe(1);
    (await expectReq(http, 'PUT', `${API}/api/days/2026-12-10`)).flush({});
    await vi.waitFor(() => expect(store.pending()).toBe(0));
  });

  it('pulls saved meals and pushes a new one', async () => {
    const { store, http } = setup();
    const shake = {
      id: 'm-shake',
      name: 'Shake',
      foods: [{ name: 'Whey', kcal: 120, p: 24, c: 3, f: 1 }],
    };
    (await expectReq(http, 'GET', `${API}/api/settings`)).flush({ activeSplit: null });
    (await expectReq(http, 'GET', `${API}/api/notes`)).flush({ notes: {} });
    (await expectReq(http, 'GET', `${API}/api/extras`)).flush({ extras: {} });
    (await expectReq(http, 'GET', `${API}/api/custom-workouts`)).flush({ workouts: [] });
    (await expectReq(http, 'GET', `${API}/api/split-days`)).flush({ workouts: [] });
    (await expectReq(http, 'GET', `${API}/api/meals`)).flush({ meals: [shake] });
    (await expectReq(http, 'GET', `${API}/api/days`)).flush([]);
    await vi.waitFor(() => expect(store.meals()).toEqual([shake]));

    const oats = { name: 'Oats', kcal: 228, p: 8, c: 39, f: 4 };
    expect(store.saveMeal('Breakfast', [oats])).toBe(true);
    const put = await expectReq(http, 'PUT', `${API}/api/meals`);
    expect(put.request.body).toEqual({
      meals: [shake, { id: 'm-breakfast', name: 'Breakfast', foods: [oats] }],
    });
    put.flush(put.request.body);
  });

  it('keeps exercise notes on the device and syncs them to the server', async () => {
    const { store, http } = setup();
    (await expectReq(http, 'GET', `${API}/api/settings`)).flush({ activeSplit: null });
    (await expectReq(http, 'GET', `${API}/api/notes`)).flush({
      notes: { 'gzclp/d1/squat': 'Use the safety bars' },
    });
    (await expectReq(http, 'GET', `${API}/api/extras`)).flush({ extras: {} });
    (await expectReq(http, 'GET', `${API}/api/custom-workouts`)).flush({ workouts: [] });
    (await expectReq(http, 'GET', `${API}/api/split-days`)).flush({ workouts: [] });
    (await expectReq(http, 'GET', `${API}/api/meals`)).flush({ meals: [] });
    (await expectReq(http, 'GET', `${API}/api/days`)).flush([]);
    await vi.waitFor(() => expect(store.sync()).toBe('synced'));
    expect(store.notes()).toEqual({ 'gzclp/d1/squat': 'Use the safety bars' });

    store.setNote('warrior-1/C/wchinup', '  No dip belt: doing lat pulldown  ');
    expect(JSON.parse(localStorage.getItem('tracker-notes-v1')!).dirty).toBe(true);
    const put = await expectReq(http, 'PUT', `${API}/api/notes`);
    expect(put.request.body).toEqual({
      notes: {
        'gzclp/d1/squat': 'Use the safety bars',
        'warrior-1/C/wchinup': 'No dip belt: doing lat pulldown',
      },
    });
    put.flush({ notes: put.request.body.notes });
    await vi.waitFor(() =>
      expect(JSON.parse(localStorage.getItem('tracker-notes-v1')!).dirty).toBe(false),
    );

    store.setNote('gzclp/d1/squat', ''); // clearing removes it
    const put2 = await expectReq(http, 'PUT', `${API}/api/notes`);
    expect(put2.request.body).toEqual({
      notes: { 'warrior-1/C/wchinup': 'No dip belt: doing lat pulldown' },
    });
    put2.flush(put2.request.body);
  });

  it('adds and removes extra exercises per workout and syncs them', async () => {
    const { store, http } = setup();
    (await expectReq(http, 'GET', `${API}/api/settings`)).flush({ activeSplit: null });
    (await expectReq(http, 'GET', `${API}/api/notes`)).flush({ notes: {} });
    (await expectReq(http, 'GET', `${API}/api/extras`)).flush({ extras: {} });
    (await expectReq(http, 'GET', `${API}/api/custom-workouts`)).flush({ workouts: [] });
    (await expectReq(http, 'GET', `${API}/api/split-days`)).flush({ workouts: [] });
    (await expectReq(http, 'GET', `${API}/api/meals`)).flush({ meals: [] });
    (await expectReq(http, 'GET', `${API}/api/days`)).flush([]);
    await vi.waitFor(() => expect(store.sync()).toBe('synced'));

    const facepull = { id: 'facepull', name: 'Face pulls', sets: 3, reps: '12–15' };
    expect(store.addExtra('warrior-1', 'C', facepull)).toBe(true);
    expect(store.addExtra('warrior-1', 'C', facepull)).toBe(false); // already there
    const put = await expectReq(http, 'PUT', `${API}/api/extras`);
    expect(put.request.body).toEqual({ extras: { 'warrior-1/C': [facepull] } });
    put.flush(put.request.body);

    store.removeExtra('warrior-1', 'C', 'facepull');
    expect(store.extras()).toEqual({});
    const put2 = await expectReq(http, 'PUT', `${API}/api/extras`);
    expect(put2.request.body).toEqual({ extras: {} });
    put2.flush(put2.request.body);
  });
});

describe('TrackerStore: your own workouts', () => {
  it('creates, renames and archives workouts and syncs the list', async () => {
    const { store, http } = setup();
    (await expectReq(http, 'GET', `${API}/api/settings`)).flush({ activeSplit: null });
    (await expectReq(http, 'GET', `${API}/api/notes`)).flush({ notes: {} });
    (await expectReq(http, 'GET', `${API}/api/extras`)).flush({ extras: {} });
    (await expectReq(http, 'GET', `${API}/api/custom-workouts`)).flush({ workouts: [] });
    (await expectReq(http, 'GET', `${API}/api/split-days`)).flush({ workouts: [] });
    (await expectReq(http, 'GET', `${API}/api/meals`)).flush({ meals: [] });
    (await expectReq(http, 'GET', `${API}/api/days`)).flush([]);
    await vi.waitFor(() => expect(store.sync()).toBe('synced'));

    expect(store.createWorkout('free', '   ')).toBeNull();
    const id = store.createWorkout('free', ' Push day ');
    expect(id).toBe('w-push-day');
    const put = await expectReq(http, 'PUT', `${API}/api/custom-workouts`);
    expect(put.request.body).toEqual({ workouts: [{ id, name: 'Push day' }] });
    put.flush(put.request.body);

    store.renameWorkout('free', id!, 'Push A');
    (await expectReq(http, 'PUT', `${API}/api/custom-workouts`)).flush({});
    store.archiveWorkout('free', id!);
    const put3 = await expectReq(http, 'PUT', `${API}/api/custom-workouts`);
    expect(put3.request.body).toEqual({ workouts: [{ id, name: 'Push A', archived: true }] });
    put3.flush({});

    expect(store.splitFor('custom', id!).workouts.map((w) => w.name)).toEqual(['Push A']);
    expect(store.splitFor('custom').workouts).toEqual([]);
    expect(store.splitFor('gzclp').id).toBe('gzclp');
  });
});

describe('TrackerStore: your own split', () => {
  it('starts with Day 1 when chosen, keeps its days apart from free workouts, and syncs both', async () => {
    const { store, http } = setup();
    (await expectReq(http, 'GET', `${API}/api/settings`)).flush({ activeSplit: null });
    (await expectReq(http, 'GET', `${API}/api/notes`)).flush({ notes: {} });
    (await expectReq(http, 'GET', `${API}/api/extras`)).flush({ extras: {} });
    (await expectReq(http, 'GET', `${API}/api/custom-workouts`)).flush({
      workouts: [{ id: 'w-free', name: 'Free' }],
    });
    (await expectReq(http, 'GET', `${API}/api/split-days`)).flush({ workouts: [] });
    (await expectReq(http, 'GET', `${API}/api/meals`)).flush({ meals: [] });
    (await expectReq(http, 'GET', `${API}/api/days`)).flush([]);
    await vi.waitFor(() => expect(store.sync()).toBe('synced'));

    store.setActiveSplit('mysplit');
    const days = await expectReq(http, 'PUT', `${API}/api/split-days`);
    expect(days.request.body).toEqual({ workouts: [{ id: 'd-day-1', name: 'Day 1' }] });
    days.flush(days.request.body);
    const prefs = await expectReq(http, 'PUT', `${API}/api/settings`);
    expect(prefs.request.body).toEqual({ activeSplit: 'mysplit' });
    prefs.flush(prefs.request.body);

    expect(store.createWorkout('splitDay', 'Upper')).toBe('d-upper');
    (await expectReq(http, 'PUT', `${API}/api/split-days`)).flush({});
    expect(store.activeSplit().workouts.map((w) => w.name)).toEqual(['Day 1', 'Upper']);
    expect(store.customWorkouts()).toEqual([{ id: 'w-free', name: 'Free' }]);
  });
});

describe('TrackerStore dates', () => {
  afterEach(() => vi.useRealTimers());

  it('moves on to the new day at midnight when it was showing today', () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    vi.setSystemTime(new Date(2026, 11, 7, 23, 59, 30));
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: FALLBACK_TOKEN, useValue: '' },
      ],
    });
    const store = TestBed.inject(TrackerStore);
    expect(store.cur()).toBe('2026-12-07');

    vi.advanceTimersByTime(60_000);
    expect(store.today()).toBe('2026-12-08');
    expect(store.cur()).toBe('2026-12-08');
    expect(store.isToday()).toBe(true);
  });

  it('stays on a past day you are looking at', () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    vi.setSystemTime(new Date(2026, 11, 7, 23, 59, 30));
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: FALLBACK_TOKEN, useValue: '' },
      ],
    });
    const store = TestBed.inject(TrackerStore);
    store.shift(-2);
    vi.advanceTimersByTime(60_000);
    expect(store.cur()).toBe('2026-12-05');
    expect(store.isToday()).toBe(false);
  });
});
