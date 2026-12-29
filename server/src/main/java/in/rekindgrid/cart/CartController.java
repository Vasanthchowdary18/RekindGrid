package in.rekindgrid.cart;

import in.rekindgrid.Writes;
import in.rekindgrid.identity.Actors;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.security.Principal;
import java.util.List;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/cart")
class CartController {
    record Selection(@NotNull @PositiveOrZero Long expectedVersion,
                     @NotNull @Size(max=24) List<@NotNull @Positive Integer> deviceIds) {}
    private final Carts carts;
    private final Actors actors;
    private final Writes writes;

    CartController(Carts carts, Actors actors, Writes writes) {
        this.carts=carts;
        this.actors=actors;
        this.writes=writes;
    }

    @GetMapping
    Carts.Cart get(Principal user) {
        return carts.view(actors.require(user,"BUYER"));
    }

    @PutMapping
    Carts.Cart replace(Principal user,@Valid @RequestBody Selection selection) {
        var buyer=actors.require(user,"BUYER");
        return writes.run(() -> carts.replace(buyer,selection.expectedVersion(),selection.deviceIds()));
    }
}
