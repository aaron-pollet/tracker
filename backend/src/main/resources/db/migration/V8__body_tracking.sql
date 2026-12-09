-- Body measurements (cm) logged on a day, one row per body part.
CREATE TABLE body_measurement (
    id       BIGSERIAL PRIMARY KEY,
    day_date DATE         NOT NULL REFERENCES day_log (day_date) ON DELETE CASCADE,
    part     VARCHAR(10)  NOT NULL,
    cm       NUMERIC(5, 1) NOT NULL,
    CONSTRAINT body_measurement_day_part_uq UNIQUE (day_date, part)
);

-- Progress photos, resized on the phone before upload (a few hundred KB each).
CREATE TABLE progress_photo (
    id           UUID PRIMARY KEY,
    taken_on     DATE        NOT NULL,
    pose         VARCHAR(10) NOT NULL,
    content_type VARCHAR(20) NOT NULL,
    data         BYTEA       NOT NULL,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX progress_photo_taken_idx ON progress_photo (taken_on);
