package in.rekindgrid.planner;

import in.rekindgrid.catalogue.AvailableStock;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
class PlanController {
    record Requirements(@NotNull @Min(1) @Max(24) Integer quantity,
                        @NotNull Integer minRamGb,
                        @NotNull @Min(0) @Max(100) Integer minHealth,
                        @NotNull @Min(100) @Max(1000000000) Long budgetPaise,
                        @NotNull Boolean sameModel,
                        @Size(max=60) String q) {}

    private final AvailableStock catalogue;
    PlanController(AvailableStock catalogue) { this.catalogue = catalogue; }

    @PostMapping("/api/v1/plans")
    KitPlanner.Plan plan(@Valid @RequestBody Requirements input) {
        if (!List.of(8,16,32).contains(input.minRamGb()) || input.budgetPaise() % 100 != 0)
            throw new ResponseStatusException(HttpStatus.valueOf(422));
        var candidates = catalogue.eligible(input.minRamGb(), input.minHealth(), input.q() == null ? "" : input.q());
        return KitPlanner.choose(candidates, input.quantity(), input.sameModel(), input.budgetPaise());
    }
}
