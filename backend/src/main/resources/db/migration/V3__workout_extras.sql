-- Exercises you added to a split's workout, on top of the program. Keyed "split/workout".
CREATE TABLE workout_extra (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    workout_key VARCHAR(81) NOT NULL,
    position    INT         NOT NULL,
    exercise_id VARCHAR(40) NOT NULL,
    name        VARCHAR(80) NOT NULL,
    sets        INT         NOT NULL,
    reps        VARCHAR(20) NOT NULL,
    CONSTRAINT workout_extra_uq UNIQUE (workout_key, exercise_id)
);
