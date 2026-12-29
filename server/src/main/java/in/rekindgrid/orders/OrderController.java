package in.rekindgrid.orders;

import in.rekindgrid.identity.Actors;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.security.Principal;
import java.util.*;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1")
class OrderController {
    private final Actors actors;
    private final Orders orders;
    private final History history;
    OrderController(Actors actors,Orders orders,History history) {
        this.actors=actors;
        this.orders=orders;
        this.history=history;
    }

    record Reserve(@NotNull @PositiveOrZero Long cartVersion,
                   @NotNull @Pattern(regexp=in.rekindgrid.Destination.ORDER) String addressCode) {}
    record Pay(@NotNull @Pattern(regexp="APPROVE|DECLINE") String outcome,
               @Pattern(regexp="UPI|CARD|NET_BANKING") String method) {}
    record Cancel(@NotNull @PositiveOrZero Long expectedVersion) {}
    record Move(@NotNull @PositiveOrZero Long expectedVersion,@NotBlank String nextStatus) {}

    @PostMapping("/orders")
    ResponseEntity<Orders.Result> reserve(Principal user,@RequestHeader("Idempotency-Key") UUID key,
                                           @Valid @RequestBody Reserve body) {
        return ResponseEntity.status(201).body(orders.reserve(actors.require(user,"BUYER"),key,
                body.cartVersion(),body.addressCode()));
    }

    @GetMapping("/orders")
    List<History.Summary> mine(Principal user) {
        return history.buyer(actors.require(user,"BUYER"));
    }

    @GetMapping("/orders/{id}")
    History.Detail detail(Principal user,@PathVariable UUID id) {
        return history.detail(id,actors.require(user,"BUYER"));
    }

    @PostMapping("/orders/{id}/attempts")
    ResponseEntity<Orders.Result> pay(Principal user,@PathVariable UUID id,
            @RequestHeader("Idempotency-Key") UUID key,@Valid @RequestBody Pay body) {
        return checked(orders.pay(actors.require(user,"BUYER"),id,key,body.outcome(),body.method()));
    }

    @PostMapping("/orders/{id}/cancel")
    ResponseEntity<Orders.Result> cancel(Principal user,@PathVariable UUID id,@Valid @RequestBody Cancel body) {
        return checked(orders.cancel(actors.require(user,"BUYER"),id,body.expectedVersion()));
    }

    // Expiry must commit before returning the conflict to the browser.
    private ResponseEntity<Orders.Result> checked(Orders.Result result) {
        return ResponseEntity.status(result.status().equals("EXPIRED")?409:200).body(result);
    }

    @GetMapping("/staff/orders")
    List<History.Summary> queue(Principal user,@RequestParam(defaultValue="") String status) {
        actors.require(user,"STAFF");
        return history.queue(status);
    }

    @GetMapping("/staff/orders/{id}")
    History.Detail staffDetail(Principal user,@PathVariable UUID id) {
        actors.require(user,"STAFF");
        return history.detail(id,null);
    }

    @PatchMapping("/staff/orders/{id}")
    Orders.Result move(Principal user,@PathVariable UUID id,@Valid @RequestBody Move body) {
        return orders.advance(actors.require(user,"STAFF"),id,body.expectedVersion(),body.nextStatus());
    }
}
