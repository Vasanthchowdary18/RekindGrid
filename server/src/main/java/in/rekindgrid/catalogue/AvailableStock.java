package in.rekindgrid.catalogue;

import com.fasterxml.jackson.annotation.JsonIgnore;
import java.util.List;

public interface AvailableStock {
    record Device(int id, @JsonIgnore int modelId, String model, String cpu, int ramGb, int ssdGb,
                  int health, String grade, long pricePaise, boolean available, String brand, int hddGb, String gpu, String screen, String os, Integer shopId, String shopName, String shopPin) {}
    record Page(List<Device> items, long total, int page, int size) {}

    /** One snapshot of all matching free units, ordered by price and then device ID. */
    List<Device> eligible(int ram, int health, String q);
}
