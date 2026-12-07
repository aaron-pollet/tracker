-- Warm-up sets are logged like any other set but left out of progression suggestions.
ALTER TABLE workout_set
    ADD COLUMN warmup BOOLEAN NOT NULL DEFAULT FALSE;
