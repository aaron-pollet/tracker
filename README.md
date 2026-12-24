# Tracker

A personal log for a 29-week cut: calories and macros, morning weight, workouts A/B, tennis days, and progress against the plan. It's an installable PWA that works offline and syncs to a small API.

| Part | Stack | Hosted on (free) |
|---|---|---|
| `frontend/` | Angular 22 (standalone, signals, zoneless), `@angular/service-worker` | GitHub Pages |
| `backend/` | Spring Boot 4, Java 25 (LTS), JPA + Flyway | Render (Docker, free web service) |
| database | PostgreSQL 18 | Neon (free plan, project `hidden-resonance-74622026`, Frankfurt) |

## How it works

- **Offline-first.** Every edit is written to `localStorage` immediately and the day is marked dirty. Dirty days are `PUT` to the API (debounced) and stay queued across restarts until the server confirms them. See `frontend/src/app/core/tracker.store.ts`.
- **Sync.** Runs on start, whenever the app comes back to the foreground, and when the network returns. It pushes pending changes first, then pulls the split, notes, extras, your free workouts, your split's days and the logged days in parallel; server data replaces local data only where there are no unsynced edits. The split, notes, extras and your own workouts are each a small `LocalDoc` synced as a whole.
- **Code layout.**
  - Frontend: `core/` holds the domain as plain, unit-tested functions (`day.model`, `day-math`, `plan` and `plan-progress`, `adaptive` (the adaptive kcal target), `health-import`, `agenda`, `splits`, `exercises`, `workout-session` for the timer and set entry, `food-entry`, `backup`) plus the store (`tracker.store`, with `local-doc` for synced settings) and thin browser wrappers (`browser`: every localStorage key and safe read/write). Pages are thin components: they read signals from the store, build view models with core functions and apply edits with `store.update(date, fn)`. The Train tab is split into `WorkoutTimer`, `ExerciseCard` (presentational: inputs in, outputs out) and `AddExercise`. TypeScript runs in strict mode with strict template checks; `yarn lint` runs ESLint (also in the deploy workflow).
  - Backend: one package per feature (`day`, `notes`, `extras`, `customworkouts`, `settings`, `security`), plus `shared` for the id shapes they validate. Controllers do HTTP, validation and DTO mapping only; services hold the rules and transactions and return their own records (e.g. `DayService.Day`, `LoginService.Result`); repositories are Spring Data.
- **API.** `GET /api/days?from&to`, `GET|PUT|DELETE /api/days/{yyyy-mm-dd}`. `PUT` replaces the whole day, so retries are harmless. Tables: `day_log`, `food_entry`, `workout_set`, `app_setting`, `exercise_note`, `workout_extra`, `custom_workout` (`backend/src/main/resources/db/migration`).
- **Auth: email + password, one user.** Until you sign in, the app shows only a sign-in screen; your log isn't even loaded.
  - There is no sign-up and no users table. Your account is two Render env vars: `TRACKER_LOGIN_EMAIL` and `TRACKER_PASSWORD_HASH` (a bcrypt hash; the password itself is stored nowhere).
  - `POST /auth/login {email, password}` returns a session token (`LoginService`, mapped to HTTP by `LoginController`). Sessions last 30 days and are HMAC-signed with `TRACKER_SESSION_SECRET`; nothing is stored server-side. Every `/api` request sends `Authorization: Bearer <session>` (`ApiTokenFilter`).
  - After 10 wrong attempts within 15 minutes, sign-in pauses until the window passes.
  - When a session is rejected, the app goes back to the sign-in screen and keeps unsynced days for after you sign in again.
  - **Sign out** (Settings) removes your log from that device; it stays on the server. **Sign out everywhere:** regenerate `TRACKER_SESSION_SECRET` in Render.
  - CORS runs before the auth check, so preflights and 401s behave in the browser. With nothing configured, all API requests are rejected.
- **Free-tier friendly.** Render sleeps after 15 min idle; the app shows "Waking the server…" and keeps working locally. Hikari keeps `minimum-idle: 0` so Neon can scale to zero. Don't add a keep-alive pinger: it would burn Neon's compute allowance.

## Workout splits

Splits are defined in code in `frontend/src/app/core/splits.ts`; pick the active one under Settings (synced through `GET/PUT /api/settings`).

| Split | Rotation |
|---|---|
| **Full body** | A / B |
| **Apollonian** | Upper → Upper/Lower → Arms/Upper → Lower |
| **Superhero Aesthetics** | Shoulders & Back → Lower Body → Chest & Arms (Tue/Thu/Sat) |
| **Warrior Shredding: Phase One** | A (Mon) / B (Wed) / C (Fri), reverse pyramid |
| **NEAL full body** | Day 1 / 2 / 3, warm-ups then a pyramid up (12–15 / 8–10 / 8–10) |
| **Basic Beginner** | r/Fitness Basic Beginner Routine: A / B, 3×5+ |
| **GZCLP** | Day 1–4 (T1/T2/T3) over Mon/Wed/Fri |
| **Home** | Home A / Home B: dip bars and dumbbells up to 16 kg, progressed by reps and harder variations |

- A workout is made of blocks (one program line each), and each block is made of slots. A slot with alternatives ("Bench press OR Dips") gets a picker. An exercise can carry a short `tip` from the program and the program's suggested rotations (`swaps`). A split can carry a `progression` line shown on the Train tab.
- **Swapping.** Every exercise can be swapped for a similar one (same movement pattern and main muscles) from `core/exercises.ts`, with the program's own rotations offered first. The swap keeps the slot's sets and reps, and the app shows whichever exercise you used last in that slot, so a swap sticks. An exercise that already has its own slot in the workout is never offered, so nothing is logged twice in one session.
- **Notes.** Each exercise slot of a split can have a standing note (e.g. why you swapped it), keyed `split/workout/slot`, synced through `GET/PUT /api/notes` (table `exercise_note`).
- Sets are stored per exercise id, so "Last time" history follows an exercise across workouts and splits (e.g. `squat`, `legpress`, `rdl` are shared). Reuse an id only for the same exercise. GZCLP's lighter T2 work uses `-t2` ids (`squat-t2`), so it doesn't mix with the heavy T1 history.
- Each logged day stores its split and workout id (`day_log.workout_split` / `workout_type`), so old days still show correctly after you switch.
- To add a split, add an entry to `SPLITS`. The tests in `core.spec.ts` check ids are unique and well-formed and that every exercise can be swapped.
- **+ Set** adds extra set rows (up to 20), e.g. for GZCLP's 6×2 and 10×1 stages.
- **Extra exercises.** You can add exercises to a split's workout (from the catalog, or any name you type) with their own sets and reps. They appear in a separate dashed "Extra exercises" card, each marked **Extra**, every time you do that workout, until you remove them. Removing one keeps its past logs. Synced through `GET/PUT /api/extras` (table `workout_extra`), keyed `split/workout`; a typed name gets a stable id `c-<slug>`.
  Adding one has a search box: type part of a name (accents and case are ignored) to filter the catalog, grouped by movement; if nothing fits, **+ Add "…" as your own exercise** adds what you typed.
- **Free workouts.** At the top of the Train tab, **+ Start empty workout** asks for a name and opens an empty workout: add any exercises with the sets and reps you want; it's saved under that name to do again. **Rename** and **Delete workout** act on the one on screen; deleting only archives it, so days you logged keep its name. They behave as one more split, `custom`: a logged day stores split `custom` and the workout's id (`w-<slug>`), and its exercises are extras keyed `custom/<id>`, so sets, notes, "Last time", warm-ups and progression tips work as in any program. Synced through `GET/PUT /api/custom-workouts`.
- **Your own split.** Settings → Workout split → **My split** (last) builds a split from scratch: add days (`d-<slug>` ids, starting with "Day 1"), and each day's exercises with their sets and reps. The Train tab then rotates through your days like any program. Days are synced through `GET/PUT /api/split-days`, exercises as extras keyed `mysplit/<day>`, logged days store split `mysplit`. Both lists share table `custom_workout` (migrations V6, V7), told apart by `kind`; each endpoint replaces only its own kind. Rules in `frontend/src/app/core/custom-workouts.ts` and `workout-choice.ts`.
- **Home workouts.** When your active split isn't Home, the Train tab has an **At home** card with Home A and Home B, so a day you can't make it to the gym is one tap, without changing your split. A day logged with one belongs to the `home` split (its rotation and "Last time" carry on from there); shared exercise ids (`dips`, `dbrow`, `bss`, …) keep one history with the gym.
- **Tick off each set.** Every set row ends in a ✓. Typing kg or reps keeps the set, but it only counts once ticked: history, "last time", progression advice, records, volume, the deload hint, the calendar and the check-in all ignore sets that aren't ticked, and so does the server's "already trained" check for reminders. An empty box shows last time's matching set as its placeholder (without one: today's last row of that kind with something typed in, ticked or not), and ticking the row takes that value for every box left empty (what you typed stays), so a repeat of last time is one tap; a row with nothing typed and no last time can't be ticked. Fixing a value of a ticked set keeps the tick; tapping ✓ again takes it back. Added warm-up sets wait for their tick too. **Finish workout** asks first when some typed sets aren't ticked. Stored as `pending` on the set (column `workout_set.pending`, migration V12); sets logged before this, or sent by an older app, have no flag and count. Rules in `core/workout-session.ts` (`enterSet`, `toggleTick`) and `ticked` in `core/day-math.ts`.
- **Rest timer.** Ticking a set off starts a rest countdown above the tab bar (on every tab): the program's rest when the exercise tip names one ("Rest 2–3 min" → 2 min), else a usual rest for the kind of exercise (heavy barbell 3 min, dumbbells and machines 2 min, isolation 90 s), and 1 min after a warm-up. −15s / +15s / Skip adjust it; at zero it beeps and buzzes (where the phone allows). It keeps an end time, so it stays right when the phone sleeps, but it can only beep while the app is open. Rules in `core/rest.ts`, state in `core/rest-timer.service.ts`.
- **Workout timer.** **Start workout** starts a clock on the Train tab; **Finish workout** stops it and shows the duration (e.g. "Finished in 56:12 · 17:02–17:58"), with **Resume** if you tapped it too early. Finishing within 20 seconds of starting asks whether to cancel the workout instead (this removes that day's workout and its sets), finish anyway, or keep going. The times are stored on the day (`day_log.workout_started_at` / `workout_finished_at`, migration V4) and shown in the Log.

## Progression

Every exercise card says what to lift: before you log, **Today** (from last time); once all your working sets are in, **Next time**. The rules live in `frontend/src/app/core/progression.ts`.

- **Double progression** by default: stay at a weight and build reps inside the program's range; once every working set reaches the top, add the smallest jump the equipment allows and start again at the bottom. Missing the bottom of the range twice in a row at the same weight means dropping about 10%.
- **Jumps by equipment** (each catalog exercise has a type; exercises you add are typed from their name): barbell lower body +5 kg (or 2.5), barbell upper body +2.5 kg (or 1.25), dumbbells the next pair up (+2 kg), machines +5 kg, leg press and hack squat +10 kg, small cable and machine work +2.5 kg, bodyweight work reps first and then +2.5 kg or a harder variation, assisted machines 5 kg less help.
- **Programs with their own scheme** follow it: Basic Beginner's 3×5+ and GZCLP's T1/T2/T3 rules.
- **Per-set targets** (Warrior Shredding, NEAL full body): a reverse pyramid like `5–6 / 6–7 / 7–8` progresses each set on its own, matching your heaviest set to set 1; a pyramid that builds up like `12–15 / 8–10 / 8–10` matches your lightest set to set 1 ("Set 1: 62.5 kg (+2.5) · Set 2: 54 kg, aim for 7 …"); rest-pause like `12–15 + 4–6 ×3` (a set, then 3 mini-sets at one weight) adds weight once every part hits the top of its range.
- **Warm-ups**: tap a set number to mark it **W**. Warm-ups are saved (`workout_set.warmup`) and shown as "+N warm-ups", but never count for "Last time" placeholders of working sets or for suggestions.
- **How to progress** on each card explains the rule for that exercise.
- **Deload hint** (top of the Train tab): when 3 or more lifts done in the last 3 weeks haven't beaten their earlier best estimated max (reps for body-weight work) in their last 3 sessions, it suggests a lighter week (~10% less weight or half the sets, well short of failure) and names them. **Done** or **Not now** hides it for 4 weeks on that device. Rules in `core/deload.ts`.
- **Warm-up** on each card plans the ramp to today's working weight (the heaviest set typed so far, else last time's): barbell lifts start with the empty bar, then ~50% × 8, 70% × 5, 85% × 2; dumbbells and machines 50% × 10, 75% × 5; body-weight work needs none. Barbell lifts show the plates per side for each set and the working weight (20 kg bar; 25 down to 1.25 kg plates). **Add as warm-up sets** logs them, marked W, before your sets. Rules in `core/warmup.ts`.
- **History** on each card (and **Strength** on the Progress tab, for any exercise you've logged) charts an exercise over 1M / 3M / 6M / 1Y / All: estimated max (Epley), heaviest set, volume (kg × reps) or best set (reps, the only one for body-weight work), with the last 5 sessions listed. Tap a point to read it. Charts are drawn by `shared/line-chart.ts` from geometry built in `core/chart.ts`.
- **Personal records**: a 🏆 line on the card when today beats every earlier session: a heavier weight, a higher estimated max, more reps at a weight than ever at that weight or more, or (body weight) more reps. After **Finish workout** the timer card sums up the session: working sets, kg moved and the records. Rules in `core/exercise-history.ts`.

## Body measurements and progress photos

- **Measurements** (Progress tab): waist, chest, hips, arm, thigh and neck in cm, logged on the day shown in the header, with how to measure each, the change since your first measurement and a chart per part. They're part of the day (`measurements` in `PUT /api/days/{date}`, table `body_measurement`, migration V8). An app version that leaves `measurements` out keeps the stored ones; an empty object clears them.
- **Progress photos**: pick a pose (front / side / back) and take or choose a photo; the phone shrinks it to 1280 px JPEG (~200 KB) before uploading, and it's stored in Postgres (`progress_photo`, at most 2 MB each and 1,000 in all). The card shows the latest photos (tap one to view or delete it) and your first and latest photo of the pose side by side. `GET /api/photos`, `GET /api/photos/{id}` (the image, cached by the phone), `POST /api/photos` (multipart: `file`, `date`, `pose`), `DELETE /api/photos/{id}`. Photos need a connection; they aren't kept offline or in the JSON backup.

## Trends and weekly check-in

- **Trends** (Progress tab) charts weight, calories, protein, training volume or workouts **daily, weekly or monthly** over 1M / 3M / 6M / 1Y / All. Weekly and monthly values average (weight, kcal, protein) or add up (volume, workouts); calories show the plan's current target and protein the 145 g minimum as a dashed line.
- **Weight trend**: daily weight shows the weigh-ins as dots and a smoothed trend line (exponential average, 10% per day, so a single salty day barely moves it; a weigh-in after a gap counts for the days it stands for), next to the plan. Rules in `core/trends.ts`.
- **Weekly check-in** (top of Progress, and a link on the Today tab on Sundays): the last 7 days' trend and change against the plan's, kcal and protein per day, weigh-ins, workouts and tennis, and what to change, following the plan's "off track" rules: too few weigh-ins, losing over 1.2 kg/week after week 2 (eat 150–200 kcal more), behind plan two weeks running (check tracking, add steps or eat 100–150 kcal less), over the kcal target, or protein under the minimum. Rules in `core/check-in.ts`.

## Food: barcodes and saved meals

- **Scan a barcode** (Food tab): the camera reads EAN/UPC codes (or type the number), the product is looked up in [Open Food Facts](https://world.openfoodfacts.org) (free and open; only the barcode is sent), and you enter the grams eaten (the label's serving by default) to log kcal and macros. The browser's own `BarcodeDetector` is used where it reads food barcodes (Chrome on Android); elsewhere (Safari on iPhone) the `barcode-detector` ponyfill loads on first scan, with its WebAssembly reader served from the app (`/zxing/zxing_reader.wasm`, copied by `angular.json`) rather than a CDN. Rules in `core/food-facts.ts`, reader in `core/barcode-reader.ts`.
- **Saved meals**: **Save as meal** under the logged foods saves the ticked foods under a name; the meal chips under "Add food" log all of a meal's foods in one tap (**Manage** deletes). Synced like notes (`GET/PUT /api/meals`, tables `saved_meal` and `saved_meal_food`, migration V9) and included in the JSON backup. Rules in `core/meals.ts`.

## Apple Health (Cronometer) and the calorie target

- **Import from Apple Health.** A web app can't read Apple Health, so an iPhone Shortcut does: every evening it reads the day's Dietary Energy, Protein, Carbohydrates and Total Fat (written to Health by Cronometer) and the day's latest Weight, and posts them to `POST /import/health` with the `X-Import-Key` header. Settings → Apple Health makes the key (shown once; only its SHA-256 is stored; a new key revokes the old; it can't read anything), shows the URL to post to, and lists the steps to build the Shortcut and its daily Personal Automation. Body: `{"date":"yyyy-MM-dd","source":"Cronometer","kcal":…,"protein":…,"carbs":…,"fat":…,"weight":…}`; numbers may be text with a unit and either decimal mark ("1 850 kcal", "104,6 kg"), weight is in kg. Only numbers that were sent are stored: calories need all three macros with them (0 is fine, blank is not), else the day is refused and nothing is imported; a blank weight is simply not imported. The answer (or `{"error":…}`) shows in the Shortcut.
- **How imports are kept.** The day's totals arrive as one read-only food entry named after the source (it replaces the previous import, never food logged in the app; 0 kcal imports nothing, as Cronometer may not have synced yet). The weight is taken unless you typed one in the app. The app's own saves (`PUT /api/days/{date}`) keep imported rows even when the phone hadn't seen the import yet, so an offline phone can't undo an import. Columns `food_entry.imported` and `day_log.weight_imported`, table `health_import` (migration V11); code in the `health` package and `DayService.importHealth`, card in `pages/settings/health-card.ts`.
- **Calorie target.** Settings → Calorie target picks **Plan** (the plan's fixed weekly targets) or **Adaptive** (synced as `kcalMode` through `/api/settings`). Adaptive estimates your maintenance from the last 21 days (needs 14 days with at least 1,000 kcal logged and 6 weigh-ins): average intake minus the weight trend's change × 7,700 kcal/kg spread over the days. The target is that minus the deficit that reaches the goal weight by the end of the plan, at no more than 1% of body weight a week and never under 1,800 kcal, rounded to 50. It applies to today and later; past days keep the plan's numbers. The card shows the estimate in both modes. Macros for a target the plan has no row for keep the nearest row's protein and fat, with carbs filling the rest. Rules in `core/adaptive.ts`.

## Log (agenda)

The **Log** tab shows a month calendar with a dot per day for a workout, food, a weigh-in and tennis, plus a month summary. Tap a day to see what you logged (weight, kcal and macros against the target, the workout with every exercise's sets); **Open this day** jumps to it on the other tabs to edit.

## Appearance

Settings → Appearance: **System** (follows the phone), **Light**, **Dark** or **Neon**, an original retro-sunset theme (deep purple, hot pink and teal with soft glows). Saved per device. Themes are `data-theme` values on `<html>`: colour tokens at the top of `frontend/src/styles.scss`, Neon's extra effects at the end.

## Reminders

Push notifications for the morning weigh-in, your workout days and the Sunday check-in. Turn them on per phone under Settings → Reminders; times are stored in your phone's time zone. A reminder is skipped when you already logged it (weight entered, workout done).

- **How it's sent.** The backend (`reminders` package) encrypts Web Push messages itself (RFC 8291 + VAPID, JDK crypto only; `WebPushCrypto`). Render's free plan sleeps, so `.github/workflows/reminders.yml` calls `POST /cron/reminders` every 30 minutes from 5:00 to 21:30 UTC (6:00–22:30 Belgian time in winter, 7:00–23:30 in summer); each call sends what fell due since the last one (catching up at most 2 hours). Reminders can therefore arrive up to about 30 minutes late. Each call wakes Render and Neon for a minute, which uses some of their free hours.
- **iPhone:** notifications only work in the app added to the Home Screen (Safari → Share → Add to Home Screen), iOS 16.4 or later.
- **One-time setup:**
  1. Make VAPID keys: `npx web-push generate-vapid-keys`. In Render set `TRACKER_PUSH_PUBLIC_KEY` and `TRACKER_PUSH_PRIVATE_KEY` to them.
  2. Make a cron token: `openssl rand -hex 32`. Set it as `TRACKER_CRON_TOKEN` in Render, and as the repository secret `TRACKER_CRON_TOKEN` on GitHub (Settings → Secrets and variables → Actions).
  3. Add the repository variable `TRACKER_API_URL` = `https://tracker-api-h1lg.onrender.com`.
  Without these the card says the server isn't set up, `/cron/reminders` answers 404 and the workflow skips itself.
- **API.** `GET /api/push/key`, `PUT|DELETE /api/push/subscription`, `POST /api/push/test`, `GET|PUT /api/reminders`. Tables: `push_subscription`, `reminder_settings`. Subscriptions the push service reports as gone are deleted.

## Local development

Requires JDK 25, Node 24 (`frontend/.nvmrc`), yarn, and Docker.

```bash
docker compose up -d                                         # Postgres on :5432
cd backend && ./mvnw spring-boot:run -Dspring-boot.run.profiles=local   # API on :8080, token "dev-token"
cd frontend && yarn install && yarn start                    # http://localhost:4200
```

On localhost the app talks to `http://localhost:8080` and skips sign-in by using the `local` profile's static `dev-token`. To try the real sign-in locally, set `TRACKER_LOGIN_EMAIL`, `TRACKER_PASSWORD_HASH` and `TRACKER_SESSION_SECRET` before starting the backend, then sign out in the app's Settings and reload.

To run the backend against your Neon database instead of Docker:

```bash
neon env pull                     # (re)writes tracker/.env.local: DATABASE_URL, DATABASE_URL_UNPOOLED, …  (gitignored)
cd backend && ./mvnw spring-boot:run -Dspring-boot.run.profiles=neon
```

The `neon` profile imports `../.env.local`; `DatabaseUrlEnvironmentPostProcessor` turns Neon's `postgresql://` URL into `spring.datasource.*` (preferring the unpooled URL, because Flyway's advisory lock needs a session).

Tests:

```bash
cd backend && ./mvnw verify          # Testcontainers: needs Docker running
cd frontend && yarn ng test --watch=false
```

## Deploying

1. **GitHub:** push to `main`. `frontend-pages.yml` tests, builds and deploys to `https://<user>.github.io/tracker/`. Pages source must be "GitHub Actions" (Settings → Pages). `backend-ci.yml` runs the backend tests.
2. **Neon:** already linked (`.neon`, gitignored). The direct connection string is `DATABASE_URL_UNPOOLED` in `.env.local`, or Neon console → Connect with pooling off.
3. **Password hash:** run this in a terminal. It asks for your password twice (so it never lands in shell history) and prints a hash starting with `$2y$12$`:
   ```bash
   htpasswd -nBC 12 "" | tr -d ':\n'; echo
   ```
   Keep the password itself in your password manager. To change it later, make a new hash and replace the env var.
4. **Render:** New → Blueprint → pick this repo (it reads `render.yaml`). Fill in the env vars:
   - `DATABASE_URL_UNPOOLED`: Neon's direct connection string
   - `TRACKER_LOGIN_EMAIL`: the email you'll sign in with
   - `TRACKER_PASSWORD_HASH`: the hash from step 3
   - `TRACKER_CORS_ORIGINS`: `https://<user>.github.io`
   - `TRACKER_SESSION_SECRET` is generated by Render. Don't set `TRACKER_API_TOKEN` in production.
5. Put the Render URL into `PROD_API_URL` in `frontend/src/app/core/settings.service.ts` (or enter it on the app's sign-in screen) and push.
6. **Phone:** open `https://<user>.github.io/tracker/`, sign in with your email and password, then:
   - iPhone: Safari → Share → **Add to Home Screen**
   - Android: Chrome → ⋮ → **Install app**

## Secrets

None are in this repo. The password hash, session secret, push keys, cron token and database connection string live only in Render's environment variables and, locally, in the gitignored `.env.local` written by the Neon CLI. Your 30-day session token is stored on your phone (in the app's local storage) after you sign in. `docker-compose.yml` and `application-local.yml` contain throwaway local-only credentials.

## Updates

When a new version is deployed, the service worker downloads it in the background and a **New version available · Update** banner appears; tapping it switches to the new version (it also checks each time the app comes back to the foreground). See `shared/update-banner.ts`.

## Backup

Settings → **Export JSON** downloads every day; **Import JSON** restores a file and syncs it.
