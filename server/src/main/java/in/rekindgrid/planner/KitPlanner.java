package in.rekindgrid.planner;

import in.rekindgrid.catalogue.AvailableStock.Device;
import java.util.*;
import java.util.stream.Collectors;

final class KitPlanner {
    enum Outcome { RECOMMENDED, OVER_BUDGET, INSUFFICIENT_STOCK }
    record Plan(Outcome outcome, List<Device> items, long totalPaise, long gapPaise, int eligibleCount) {}

    // Stock arrives ordered by (price, id). Grouping preserves that order.
    // Replacing any member of the first N with a later device cannot reduce cost.
    static Plan choose(List<Device> sorted, int quantity, boolean sameModel, long budget) {
        Collection<List<Device>> groups = sameModel
            ? sorted.stream().collect(Collectors.groupingBy(Device::modelId)).values()
            : List.of(sorted);
        int largest = 0;
        List<Device> best = List.of();
        long cost = Long.MAX_VALUE;
        for (var group : groups) {
            largest = Math.max(largest, group.size());
            if (group.size() < quantity) continue;
            var kit = group.subList(0,quantity);
            long total = kit.stream().mapToLong(Device::pricePaise).sum();
            if (total < cost || (total == cost && earlierIds(kit,best))) {
                best = kit;
                cost = total;
            }
        }
        if (best.isEmpty()) return new Plan(Outcome.INSUFFICIENT_STOCK, List.of(), 0, 0, largest);
        if (cost > 9_007_199_254_740_991L)
            throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.valueOf(422));
        long gap = Math.max(0, cost - budget);
        return new Plan(gap == 0 ? Outcome.RECOMMENDED : Outcome.OVER_BUDGET,
            List.copyOf(best), cost, gap, largest);
    }

    private static boolean earlierIds(List<Device> a, List<Device> b) {
        for (int i=0; i<a.size(); i++) {
            int comparison = Integer.compare(a.get(i).id(), b.get(i).id());
            if (comparison != 0) return comparison < 0;
        }
        return false;
    }
}
