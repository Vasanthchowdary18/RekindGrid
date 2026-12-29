package in.rekindgrid.catalogue;

import java.util.List;
import in.rekindgrid.catalogue.AvailableStock.Page;
import in.rekindgrid.catalogue.AvailableStock.Device;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1/devices")
class CatalogueController {
    private final StockReader stock;
    CatalogueController(StockReader stock) { this.stock = stock; }

    @GetMapping
    @Transactional(readOnly = true, isolation = org.springframework.transaction.annotation.Isolation.REPEATABLE_READ)
    Page list(@RequestParam(defaultValue="") String q, @RequestParam(defaultValue="0") int ram,
              @RequestParam(defaultValue="0") int health, @RequestParam(defaultValue="0") int page,
              @RequestParam(defaultValue="12") int size) {
        if (q.length() > 60 || !List.of(0,8,16,32).contains(ram) || health < 0 || health > 100
                || page < 0 || size < 1 || size > 24) throw new ResponseStatusException(HttpStatus.valueOf(422));
        return stock.list(q,ram,health,page,size);
    }

    @GetMapping("/{id}")
    Device passport(@PathVariable int id) {
        return stock.passport(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }
}
