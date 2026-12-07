-- Days of the split you build in Settings ("Build your own split") are stored next to your free workouts,
-- told apart by kind. Their exercises are extras keyed "mysplit/<id>"; logged days store split "mysplit".
ALTER TABLE custom_workout ADD COLUMN kind VARCHAR(10) NOT NULL DEFAULT 'FREE';
