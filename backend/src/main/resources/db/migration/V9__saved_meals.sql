-- Meals you saved to log again in one tap: a name and its foods.
CREATE TABLE saved_meal (
    id       VARCHAR(40) PRIMARY KEY,
    name     VARCHAR(80) NOT NULL,
    position INT         NOT NULL
);

CREATE TABLE saved_meal_food (
    id       BIGSERIAL PRIMARY KEY,
    meal_id  VARCHAR(40)   NOT NULL REFERENCES saved_meal (id) ON DELETE CASCADE,
    position INT           NOT NULL,
    name     VARCHAR(80)   NOT NULL,
    kcal     NUMERIC(7, 1) NOT NULL DEFAULT 0,
    protein  NUMERIC(6, 1) NOT NULL DEFAULT 0,
    carbs    NUMERIC(6, 1) NOT NULL DEFAULT 0,
    fat      NUMERIC(6, 1) NOT NULL DEFAULT 0
);
CREATE INDEX saved_meal_food_meal_idx ON saved_meal_food (meal_id);
