-- One row per calendar day; foods and workout sets hang off it.
CREATE TABLE day_log (
    day_date     DATE PRIMARY KEY,
    weight       NUMERIC(5, 1),
    tennis       BOOLEAN      NOT NULL DEFAULT FALSE,
    -- The split (e.g. 'fullbody', 'apollonian') and the workout within it (e.g. 'A', 'upper').
    -- Split definitions live in the frontend (core/splits.ts); the database stores their ids.
    workout_split VARCHAR(40),
    workout_type  VARCHAR(40),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT day_log_workout_chk CHECK ((workout_split IS NULL) = (workout_type IS NULL))
);

CREATE TABLE food_entry (
    id       BIGSERIAL PRIMARY KEY,
    day_date DATE         NOT NULL REFERENCES day_log (day_date) ON DELETE CASCADE,
    position INT          NOT NULL,
    name     VARCHAR(80)  NOT NULL,
    kcal     NUMERIC(7, 1) NOT NULL DEFAULT 0,
    protein  NUMERIC(6, 1) NOT NULL DEFAULT 0,
    carbs    NUMERIC(6, 1) NOT NULL DEFAULT 0,
    fat      NUMERIC(6, 1) NOT NULL DEFAULT 0
);
CREATE INDEX food_entry_day_idx ON food_entry (day_date);

CREATE TABLE workout_set (
    id          BIGSERIAL PRIMARY KEY,
    day_date    DATE        NOT NULL REFERENCES day_log (day_date) ON DELETE CASCADE,
    exercise_id VARCHAR(40) NOT NULL,
    set_index   INT         NOT NULL,
    kg          NUMERIC(6, 1),
    reps        INT
);
CREATE INDEX workout_set_day_idx ON workout_set (day_date);

-- Synced app preferences, e.g. name 'active_split'.
CREATE TABLE app_setting (
    name       VARCHAR(40)  PRIMARY KEY,
    value      VARCHAR(200) NOT NULL,
    updated_at TIMESTAMPTZ  NOT NULL DEFAULT now()
);
