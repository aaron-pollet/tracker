-- Food and weight that came from Apple Health (Cronometer) through the iPhone Shortcut. The app's own
-- saves leave imported rows alone, and a weight typed in the app wins over an imported one.
ALTER TABLE food_entry ADD COLUMN imported BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE day_log ADD COLUMN weight_imported BOOLEAN NOT NULL DEFAULT FALSE;

-- The Shortcut's key (one row): only its SHA-256 is stored, and the key can do nothing but import.
CREATE TABLE health_import (
    id               INT PRIMARY KEY CHECK (id = 1),
    key_hash         VARCHAR(64) NOT NULL,
    key_created_at   TIMESTAMPTZ NOT NULL,
    last_import_at   TIMESTAMPTZ,
    last_import_date DATE
);
