-- Phones that asked for push notifications (Web Push subscriptions).
CREATE TABLE push_subscription (
    endpoint   VARCHAR(1000) PRIMARY KEY,
    p256dh     VARCHAR(200)  NOT NULL,
    auth       VARCHAR(100)  NOT NULL,
    -- The app's address on that phone, opened when a notification is tapped.
    app_url    VARCHAR(300)  NOT NULL,
    created_at TIMESTAMPTZ   NOT NULL DEFAULT now()
);

-- When to remind you (one row). A null time means that reminder is off.
CREATE TABLE reminder_settings (
    id            INT PRIMARY KEY CHECK (id = 1),
    time_zone     VARCHAR(60) NOT NULL,
    weigh_in      TIME,
    workout       TIME,
    -- ISO weekdays, 1 = Monday ... 7 = Sunday, e.g. '1,3,5'.
    workout_days  VARCHAR(20) NOT NULL DEFAULT '',
    check_in      TIME,
    last_run_at   TIMESTAMPTZ
);
