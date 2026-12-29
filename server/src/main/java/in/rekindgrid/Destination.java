package in.rekindgrid;

public final class Destination {
    private Destination() {}
    public static final String PIN = "(411001|500081|560001|600001|400001|110001|520010|523001|530001|700001)";
    public static final String SAVED = "(SHOP|HOME_[1-9][0-9]{0,2})_" + PIN;
    public static final String ORDER = "DEMO_PUNE|DEMO_HYD|" + SAVED;
}
