-- Standing notes on exercises in a split, e.g. a swap you made and why.
-- Keyed "split/workout/slot" (ids from the app's splits.ts).
CREATE TABLE exercise_note (
    note_key   VARCHAR(130) PRIMARY KEY,
    note       VARCHAR(300) NOT NULL,
    updated_at TIMESTAMPTZ  NOT NULL DEFAULT now()
);
