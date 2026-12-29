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
              @RequestParam(defaultValue="12") int size,
              @RequestParam(defaultValue="") String brand, @RequestParam(defaultValue="0") long maxPrice,
              @RequestParam(defaultValue="0") int ssd, @RequestParam(defaultValue="price") String sort,
              @RequestParam(defaultValue="0") int shop, @RequestParam(defaultValue="") String grade) {
        if (shop<0 || !List.of("","Good","Excellent").contains(grade) || q.length() > 60 || !List.of(0,8,16,32).contains(ram) || health < 0 || health > 100
                || brand.length()>40 || maxPrice<0 || maxPrice>10000000 || ssd<0 || !List.of("price","high","ram","battery").contains(sort) || page < 0 || size < 1 || size > 24) throw new ResponseStatusException(HttpStatus.valueOf(422));
        return stock.list(q,ram,health,page,size,brand,maxPrice,ssd,sort,shop,grade);
    }

    @GetMapping("/{id}")
    Device passport(@PathVariable int id) {
        return stock.passport(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }
}
