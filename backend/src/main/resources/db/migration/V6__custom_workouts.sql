-- Workouts you build yourself (the Train tab's "+ Empty workout"). Their exercises are stored as extras
-- keyed "custom/<id>"; days that logged one store split "custom" and the workout id.
-- Deleting one only archives it, so old days keep its name.
CREATE TABLE custom_workout (
    id         VARCHAR(40) PRIMARY KEY,
    name       VARCHAR(40) NOT NULL,
    position   INT         NOT NULL,
    archived   BOOLEAN     NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMPTZ NOT NULL
);
