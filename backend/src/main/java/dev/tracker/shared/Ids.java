package dev.tracker.shared;

/**
 * Shapes of the ids and keys the app sends. Split, workout, slot and exercise ids are defined by the
 * frontend; the API only checks their shape. Kept in step with the frontend's normalizers.
 */
public final class Ids {

    /** A split, workout, slot or exercise id. */
    public static final String ID = "[A-Za-z0-9-]{1,40}";

    /** One workout of a split: "split/workout". */
    public static final String WORKOUT_KEY = "^" + ID + "/" + ID + "$";

    /** One exercise slot of a split's workout: "split/workout/slot". */
    public static final String NOTE_KEY = "^" + ID + "/" + ID + "/" + ID + "$";

    private Ids() {
    }
}
