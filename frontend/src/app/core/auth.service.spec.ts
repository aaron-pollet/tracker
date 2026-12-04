import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AuthService, decodeSession, FALLBACK_TOKEN } from './auth.service';

const API = 'https://api.test';
const b64url = (s: string) => btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const SESSION = `v1.${b64url('me@example.com:9999999999')}.sig`;
const providers = [
  provideHttpClient(),
  provideHttpClientTesting(),
  { provide: FALLBACK_TOKEN, useValue: '' }, // tests run on localhost: no dev shortcut
];

function setup() {
  localStorage.clear();
  TestBed.configureTestingModule({ providers });
  return { auth: TestBed.inject(AuthService), http: TestBed.inject(HttpTestingController) };
}

describe('AuthService', () => {
  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
    localStorage.clear();
  });

  it('signs in with email and password and keeps the session', async () => {
    const { auth, http } = setup();
    expect(auth.signedIn()).toBe(false);
    const done = auth.signIn(API, 'me@example.com', 'pw');
    const req = http.expectOne(`${API}/auth/login`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ email: 'me@example.com', password: 'pw' });
    req.flush({ token: SESSION });
    expect(await done).toBe(true);
    expect(auth.signedIn()).toBe(true);
    expect(auth.login()).toBe('me@example.com');
    expect(JSON.parse(localStorage.getItem('tracker-auth-v1')!)).toEqual({ token: SESSION });
  });

  it('reports a wrong password or a paused sign-in', async () => {
    const { auth, http } = setup();
    let done = auth.signIn(API, 'me@example.com', 'nope');
    http.expectOne(`${API}/auth/login`).flush(null, { status: 401, statusText: 'Unauthorized' });
    expect(await done).toBe(false);
    expect(auth.error()).toBe('invalid');
    expect(auth.signedIn()).toBe(false);

    done = auth.signIn(API, 'me@example.com', 'nope');
    http
      .expectOne(`${API}/auth/login`)
      .flush(null, { status: 429, statusText: 'Too Many Requests' });
    await done;
    expect(auth.error()).toBe('throttled');
  });

  it('ignores a stored session that has expired', () => {
    localStorage.setItem(
      'tracker-auth-v1',
      JSON.stringify({ token: `v1.${b64url('me@example.com:1')}.sig` }),
    );
    TestBed.configureTestingModule({ providers });
    expect(TestBed.inject(AuthService).signedIn()).toBe(false);
    expect(localStorage.getItem('tracker-auth-v1')).toBeNull();
  });
});

describe('decodeSession', () => {
  it('reads the account and expiry', () => {
    expect(decodeSession(`v1.${b64url('me@example.com:1800000000')}.sig`)).toEqual({
      login: 'me@example.com',
      expires: 1800000000000,
    });
  });

  it('rejects anything else', () => {
    expect(decodeSession('dev-token')).toBeNull();
    expect(decodeSession('v1.%%%.sig')).toBeNull();
    expect(decodeSession(`v1.${b64url('no-expiry')}.sig`)).toBeNull();
  });
});
