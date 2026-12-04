-- When the workout was started and finished (the Train tab's timer). Both optional.
ALTER TABLE day_log
    ADD COLUMN workout_started_at  TIMESTAMPTZ,
    ADD COLUMN workout_finished_at TIMESTAMPTZ;
