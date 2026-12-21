-- A set typed in but not ticked off yet: kept so it survives a reload, but it doesn't count (history,
-- progression, records, "already trained"). Every set logged before this existed was done, hence the default.
ALTER TABLE workout_set ADD COLUMN pending BOOLEAN NOT NULL DEFAULT FALSE;
