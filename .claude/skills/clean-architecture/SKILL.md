---
name: clean-architecture
description: >-
  How code is structured in this repo (Angular frontend + Spring Boot backend) and the clean-code rules and
  design patterns every change must follow. Use before writing, changing, refactoring or reviewing any code
  here: a new feature, page, component, store field, API endpoint, entity, migration or test, a bug fix, or a
  question like "where should this go?" or "is this clean?".
---

# Clean code and architecture in the tracker

The app is small and personal, but it is built to stay easy to change. Every change follows the layering
below, uses the named patterns where they fit, and leaves the code at least as clean as it found it.
When existing code breaks a rule and you are working in it, fix it (or say why not).

## Layers and where code goes

Dependencies point inward: UI → store → domain. Backend: controller → service → repository.

### Frontend (`frontend/src/app`)

| Layer | Lives in | Holds | Must not |
|---|---|---|---|
| Domain | `core/*.ts` except the services | Types and **pure functions**: `day.model` (types, limits, `normalizeDay`), `day-math` (totals, averages, suggestions, history, formatting), `plan` (targets and on-track rules) and `plan-progress` (overall and weekly numbers), `agenda` (calendar, summaries), `splits` / `exercises` (catalog data, notes and extras rules), `custom-workouts` / `workout-choice` (free workouts as the `custom` split, your own split as `mysplit`; which workout is on screen), `progression` (next-load advice), `workout-session` (timer and set-entry edits), `food-entry` (the food form), `backup` (import/export files) | Import Angular, touch `localStorage`, call HTTP, read the clock implicitly (pass `now` in) |
| State | `core/tracker.store.ts`, `core/local-doc.ts` | Signals for all app data (including `today`, which moves on at midnight), offline-first persistence, sync | Contain UI wording or feature rules that can be a pure function |
| Infrastructure | `core/browser.ts`, `api.service.ts`, `auth.service.ts`, `settings.service.ts`, `theme.service.ts` | localStorage keys and safe access (`STORAGE`, `readJson`, …), HTTP, auth token, device settings | Hold domain rules; use `localStorage` directly (go through `browser.ts`) |
| Pages (containers) | `pages/<tab>/<tab>.ts` | Read store signals, build view models with `computed`, turn UI events into `store.update(date, edit)` calls | Duplicate domain logic, grow past ~250 lines (split it) |
| Components (presentational) | `pages/<tab>/<thing>.ts` | `input()`s in, `output()`s out, local UI state only (e.g. "is the note open") | Inject the store, unless the component owns one self-contained feature (like `WorkoutTimer`, `AddExercise`) |

### Backend (`backend/src/main/java/dev/tracker`)

- **One package per feature**: `day`, `notes`, `extras`, `customworkouts`, `settings`, `security`, `config`. New features get a
  new package, not a corner of an existing one. `shared` holds only what several features validate the same
  way (`Ids`); features don't import each other's DTOs.
- **Controller**: HTTP mapping, request/response records with Bean Validation, mapping DTO ↔ service types.
  No repositories, no `@Transactional`, no business rules. (A two-line settings controller may skip the service;
  add one as soon as there is logic.)
- **Service** (`@Service`): transactions and rules (e.g. "replace all", "drop a finish before the start",
  sign-in throttling). Returns its own plain records (`DayService.Day`, `LoginService.Result`), never web DTOs.
- **Repository**: Spring Data interfaces only.
- **Entity**: JPA mapping, no logic beyond setters keeping invariants (e.g. `updatedAt`).
- **Schema** changes only through a new Flyway migration `V<n>__<what>.sql`; JPA runs with `ddl-auto=validate`.

## Design patterns in use (use them, name them in comments when it helps)

- **Repository** (backend): Spring Data repositories behind services.
- **Service layer** (backend): one service per feature owning its transactions.
- **DTO / mapper**: request/response records at the edge, mapped in the controller (`ExtrasController.toDto`,
  `DayController.toDto` / `fromDto`).
- **Result type** (backend): a sealed interface of outcomes (`LoginService.Result`) that the controller maps to
  HTTP statuses with a `switch`.
- **Container / presentational components** (frontend): `Train` (container) renders `ExerciseCard`
  (presentational) with a view model (`ExerciseRow`) built by a pure builder (`exerciseRow`).
- **View model**: build what the template needs in a `computed`, not with logic in the template.
- **Observer via signals**: state is `signal` / `computed` / `linkedSignal`; per-screen state that must reset
  when the date or workout changes is a `linkedSignal` keyed on that source.
- **Command on a draft**: every edit to a day is a function `(d: Day) => void` passed to
  `store.update(date, fn)`, which clones, applies, persists and queues the sync. Put reusable edits in
  `core/` (e.g. `startTimer`, `enterSet`, `clearWorkout`).
- **Offline-first store with dirty tracking** (`TrackerStore`): write locally first, mark dirty, debounce the
  PUT, clear the flag only when the server confirms the version that was sent.
- **Generic synced document** (`LocalDoc<T>`): any small whole-value setting (split, notes, extras, custom workouts) uses it.
  Don't hand-write another dirty/push loop.
- **Facade**: `ApiService` is the only place that knows URLs.
- **Memoization keyed by identity**: caches use a `WeakMap` keyed on the immutable `days` object
  (see `workoutDates` in `day-math`), so they can't go stale.
- **Normalizer at the boundary**: anything from storage, the server or an import file passes through
  `normalizeDay` / `cleanExtras` / `cleanNotes` before use. Trust nothing that crosses a boundary.

Don't add a pattern for its own sake: no abstract base classes, factories or interfaces with one
implementation. Use a pattern when it removes duplication or makes a rule testable.

## Clean-code rules

- **Single responsibility**: a function does one thing; a component has one reason to change.
- **Small functions, few parameters**: more than 3–4 parameters → pass one named object
  (see `RowContext`, `enterSet(d, at, …)`).
- **No duplication**: when the same logic or limit appears twice, extract it into `core/` (frontend) or the
  service / `shared` (backend). Limits the API enforces (`MAX_SETS`, `NOTE_MAX`, `FOOD_NAME_MAX`, …) are named
  once and bound into templates (`[attr.maxlength]="noteMax"`), never retyped.
- **No flag parameters**: a boolean that switches what a function builds means two functions
  (`programRow` / `extraRow`).
- **No nested ternaries**: use `if` returns or a lookup table (`signInError`, `syncStateFor`).
- **Names say what, not how**: `replacesAnother`, `slotChoiceIds`, `CANCEL_WINDOW_MS`. No magic numbers:
  name them as constants next to the rule that uses them.
- **Pure where possible**: pass time in (`now: Date`) instead of calling `Date.now()` inside domain code.
  Pages read today's date from `store.today()`, never `todayStr()` in a `computed` (it would never update).
- **Types**: TypeScript `strict` and Angular `strictTemplates` are on. No `any`: untrusted input is `unknown`,
  read through a `Loose` record in the normalizers. ESLint (angular-eslint, `eslint.config.js`) must pass, and
  the deploy workflow runs it; templates use `===` / `!==`.
- **Visibility**: component members used only by the template are `protected`; inputs/outputs are public.
- **Immutable updates**: never mutate signal values in place; replace them (the store's `update` clones for you).
- **Explicit over clever**: e.g. `@if (x !== null)`, never `@if (x; as y)` when `0` is a valid value.
- **Comments explain why** (a rule, a trade-off), not what the next line does. Every exported function and
  class gets a one-line doc comment.
- **Errors**: validate at the boundary (Bean Validation, normalizers); inside, assume valid data.
  User-facing messages say what to do next.
- **Keep the diff focused**: the whole frontend is Prettier-formatted, so formatting a file you change
  doesn't touch unrelated lines.

## Tests are part of the change

- Every pure function in `core/` gets a unit test (`core/*.spec.ts`); every rule fixed after a bug gets a test
  that would have caught it.
- Components with behaviour (prompts, timers) get a TestBed test (see `pages/train/workout-timer.spec.ts`);
  sign the store out with `{ provide: FALLBACK_TOKEN, useValue: '' }` so it makes no requests.
- Backend: MockMvc API tests against Testcontainers Postgres (`backend/src/test/java/dev/tracker/*ApiTests.java`).
- Run before calling anything done:
  - Frontend: `export PATH=/opt/homebrew/opt/node@24/bin:$PATH && cd frontend && yarn ng lint && yarn ng test --watch=false && yarn ng build`
    (Node 24 is required; Node 23 crashes the test runner).
  - Backend: `cd backend && ./mvnw test`.
  - Formatting: `npx prettier --check "src/**/*.{ts,html,scss}"` must pass (print width 100).

## Checklist before you finish

1. Is each new piece of code in the right layer (table above)?
2. Is any domain rule written inside a component or controller? Move it to `core/` or a service.
3. Did anything get duplicated? Extract it.
4. Any function with >4 parameters, a flag parameter, a component >250 lines, or a nested ternary? Split it.
5. Are new rules covered by tests, and do frontend tests, build and backend tests pass?
6. Did the README's feature or "Code layout" section change? Update it.
