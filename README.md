# Tracker

A personal log for a 29-week cut: calories and macros, morning weight, workouts A/B, tennis days, and progress against the plan. It's an installable PWA that works offline and syncs to a small API.

| Part | Stack | Hosted on (free) |
|---|---|---|
| `frontend/` | Angular 22 (standalone, signals, zoneless), `@angular/service-worker` | GitHub Pages |
| `backend/` | Spring Boot 4, Java 25 (LTS), JPA + Flyway | Render (Docker, free web service) |
| database | PostgreSQL 17 | Neon (free plan) |

## How it works

- **Offline-first.** Every edit is written to `localStorage` immediately and the day is marked dirty. Dirty days are `PUT` to the API (debounced) and stay queued across restarts until the server confirms them. See `frontend/src/app/core/tracker.store.ts`.
- **Sync.** Runs on start, whenever the app comes back to the foreground, and when the network returns. It pushes pending days first, then pulls all days; server data replaces local data only for days with no unsynced edits.
- **API.** `GET /api/days?from&to`, `GET|PUT|DELETE /api/days/{yyyy-mm-dd}`. `PUT` replaces the whole day, so retries are harmless. Tables: `day_log`, `food_entry`, `workout_set` (`backend/src/main/resources/db/migration`).
- **Auth.** Single user. Every `/api` request needs `Authorization: Bearer <TRACKER_API_TOKEN>` (`ApiTokenFilter`). With no token configured, all API requests are rejected. CORS runs first, so preflights and 401s behave in the browser.
- **Free-tier friendly.** Render sleeps after 15 min idle; the app shows "Waking the server…" and keeps working locally. Hikari keeps `minimum-idle: 0` so Neon can scale to zero. Don't add a keep-alive pinger: it would burn Neon's compute allowance.

## Workout splits

Splits are defined in code in `frontend/src/app/core/splits.ts`. Two exist now: **Full body** (A/B) and **Apollonian** (Upper → Upper/Lower → Arms/Upper → Lower). Pick the active one under Settings; the choice is synced through `GET/PUT /api/settings`.

- A workout is made of blocks (one program line each), and each block is made of slots. A slot with alternatives ("Bench press OR Dips") gets a picker; Δ/Θ/Ω are slots with a preset list of lats/shoulder/ab exercises.
- Sets are stored per exercise id, so "Last time" history follows an exercise across workouts and splits (e.g. `squat`, `legpress`, `rdl` are shared). Reuse an id only for the same exercise.
- Each logged day stores its split and workout id (`day_log.workout_split` / `workout_type`), so old days still show correctly after you switch.
- To add a split, add an entry to `SPLITS`. The test in `core.spec.ts` checks ids are unique and well-formed.

## Local development

Requires JDK 25, Node 24 (`frontend/.nvmrc`), yarn, and Docker.

```bash
docker compose up -d                                         # Postgres on :5432
cd backend && ./mvnw spring-boot:run -Dspring-boot.run.profiles=local   # API on :8080, token "dev-token"
cd frontend && yarn install && yarn start                    # http://localhost:4200
```

On localhost the app talks to `http://localhost:8080` with the `dev-token` automatically.

Tests:

```bash
cd backend && ./mvnw verify          # Testcontainers: needs Docker running
cd frontend && yarn ng test --watch=false
```

## Deploying

1. **GitHub:** push to `main`. `frontend-pages.yml` tests, builds and deploys to `https://<user>.github.io/tracker/`. Pages source must be "GitHub Actions" (Settings → Pages). `backend-ci.yml` runs the backend tests.
2. **Neon:** create a free project (region close to Render, e.g. AWS Frankfurt). From the connection details build:
   `jdbc:postgresql://<host>/<database>?sslmode=require` plus the username and password.
3. **Render:** New → Blueprint → pick this repo (it reads `render.yaml`). Fill in the env vars:
   - `SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME`, `SPRING_DATASOURCE_PASSWORD` from Neon
   - `TRACKER_API_TOKEN`: generate with `openssl rand -hex 32` and keep it in your password manager
   - `TRACKER_CORS_ORIGINS`: `https://<user>.github.io`
4. Put the Render URL into `PROD_API_URL` in `frontend/src/app/core/settings.service.ts` (or enter it in the app's Settings) and push.
5. **Phone:** open `https://<user>.github.io/tracker/`, open Settings (gear icon) and paste the token, then:
   - iPhone: Safari → Share → **Add to Home Screen**
   - Android: Chrome → ⋮ → **Install app**

## Secrets

None are in this repo. The API token and database credentials live only in Render's environment variables. The token is also stored on your phone (in the app's local storage), entered via Settings. `docker-compose.yml` and `application-local.yml` contain throwaway local-only credentials.

## Backup

Settings → **Export JSON** downloads every day; **Import JSON** restores a file and syncs it.
