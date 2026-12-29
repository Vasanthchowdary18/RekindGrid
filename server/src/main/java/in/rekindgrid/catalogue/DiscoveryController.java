package in.rekindgrid.catalogue;

import in.rekindgrid.Problem;
import in.rekindgrid.identity.Actors;
import in.rekindgrid.catalogue.AvailableStock.Device;
import java.security.Principal;
import java.util.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/profile/discovery")
class DiscoveryController {
    private final Actors actors;
    private final StockReader stock;
    private final JdbcClient db;

    DiscoveryController(Actors actors, StockReader stock, JdbcClient db) {
        this.actors=actors;
        this.stock=stock;
        this.db=db;
    }

    record Library(List<Device> saved, List<Device> recent, List<Device> suggested) {}

    @GetMapping
    Library get(Principal user) {
        UUID buyer=actors.require(user,"BUYER");
        return new Library(stock.history(buyer,"saved"),stock.history(buyer,"recent"),stock.suggestions(buyer));
    }

    @Transactional
    @PutMapping("/{kind}/{id}")
    boolean add(Principal user,@PathVariable String kind,@PathVariable int id) {
        UUID buyer=actors.require(user,"BUYER");
        if (!Set.of("saved","recent").contains(kind) || stock.passport(id).isEmpty())
            throw new Problem(404,"NOT_FOUND");
        db.sql("SELECT id FROM account WHERE id=? FOR UPDATE").param(buyer).query(UUID.class).single();
        db.sql("""
            INSERT INTO buyer_interest(buyer_id,kind,device_id) VALUES (?,?,?)
            ON CONFLICT(buyer_id,kind,device_id) DO UPDATE SET added=clock_timestamp()
            """).params(buyer,kind,id).update();
        if (kind.equals("recent")) {
            db.sql("""
                DELETE FROM buyer_interest WHERE buyer_id=? AND kind='recent' AND device_id IN
                (SELECT device_id FROM buyer_interest WHERE buyer_id=? AND kind='recent'
                 ORDER BY added DESC,device_id OFFSET 12)
                """).params(buyer,buyer).update();
        } else if (db.sql("SELECT count(*) FROM buyer_interest WHERE buyer_id=? AND kind='saved'")
                .param(buyer).query(Integer.class).single()>100) throw new Problem(422,"WISHLIST_FULL");
        return true;
    }

    @DeleteMapping("/saved/{id}")
    boolean remove(Principal user,@PathVariable int id) {
        db.sql("DELETE FROM buyer_interest WHERE buyer_id=? AND device_id=? AND kind='saved'")
            .params(actors.require(user,"BUYER"),id).update();
        return true;
    }

    @DeleteMapping("/recent")
    boolean clear(Principal user) {
        db.sql("DELETE FROM buyer_interest WHERE buyer_id=? AND kind='recent'")
            .param(actors.require(user,"BUYER")).update();
        return true;
    }
}
