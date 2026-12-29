package in.rekindgrid.cart;

import in.rekindgrid.Problem;
import java.util.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;

@Service
public class Carts {
    private final JdbcClient db;
    Carts(JdbcClient db) { this.db = db; }

    public record Item(int id, String model, String cpu, int ramGb, int ssdGb, int hddGb, int health,
                       String grade, long pricePaise, boolean available, long quotedPaise) {}
    public record Cart(long version, List<Item> items, long totalPaise) {}
    public record Locked(UUID id, List<Item> items, long totalPaise) {}
    private record Header(UUID id, long version) {}

    private static final String DETAILS = """
        SELECT d.id,m.name AS model,m.cpu,d.ram_gb,d.ssd_gb,d.hdd_gb,d.health,d.grade,d.price_paise,
               d.listed AND d.active_order_id IS NULL AS available, c.quoted_paise
        FROM cart_item c JOIN device d ON d.id=c.device_id JOIN model m ON m.id=d.model_id
        WHERE c.cart_id=? ORDER BY d.id
        """;

    @Transactional(readOnly=true, isolation=Isolation.REPEATABLE_READ)
    public Cart view(UUID buyer) {
        return read(buyer);
    }

    private Cart read(UUID buyer) {
        var header = db.sql("SELECT id,version FROM cart WHERE buyer_id=?").param(buyer).query(Header.class).optional();
        if (header.isEmpty()) return new Cart(0,List.of(),0);
        var items = db.sql(DETAILS).param(header.get().id()).query(Item.class).list();
        return new Cart(header.get().version(),items,total(items));
    }

    private long total(List<Item> items) {
        long sum = items.stream().mapToLong(Item::pricePaise).sum();
        if (sum > 9007199254740991L) throw new Problem(422,"TOTAL_TOO_HIGH");
        return sum;
    }

    private UUID lock(UUID buyer, long version) {
        db.sql("INSERT INTO cart(id,buyer_id) VALUES (?,?) ON CONFLICT DO NOTHING")
            .params(UUID.randomUUID(),buyer).update();
        Header header = db.sql("SELECT id,version FROM cart WHERE buyer_id=? FOR UPDATE")
            .param(buyer).query(Header.class).single();
        if (header.version()!=version) throw new Problem(409,"CART_CHANGED");
        return header.id();
    }

    public Cart replace(UUID buyer, long version, List<Integer> ids) {
        if (new HashSet<>(ids).size()!=ids.size()) throw new Problem(422,"DUPLICATE_DEVICE");
        UUID cart = lock(buyer,version);
        if (!ids.isEmpty()) {
            var free = db.sql("""
                SELECT id FROM device WHERE id IN (:ids) AND listed AND active_order_id IS NULL
                ORDER BY id FOR UPDATE
                """).param("ids",ids).query(Integer.class).list();
            var missing = ids.stream().filter(id -> !free.contains(id)).toList();
            if (!missing.isEmpty()) throw new Problem(409,"STOCK_CHANGED",missing);
        }
        clear(cart);
        if (!ids.isEmpty()) db.sql("""
            INSERT INTO cart_item(cart_id,device_id,quoted_paise)
            SELECT :cart,id,price_paise FROM device WHERE id IN (:ids)
            """).param("cart",cart).param("ids",ids).update();
        return read(buyer);
    }

    public Locked forCheckout(UUID buyer,long version) {
        UUID cart = lock(buyer,version);
        var items = db.sql(DETAILS+" FOR UPDATE OF d").param(cart).query(Item.class).list();
        if (items.isEmpty()) throw new Problem(409,"EMPTY_CART");
        var changes = items.stream().filter(i -> !i.available() || i.pricePaise()!=i.quotedPaise())
            .map(Item::id).toList();
        if (!changes.isEmpty()) throw new Problem(409,"STOCK_CHANGED",changes);
        return new Locked(cart,items,total(items));
    }

    public void clear(UUID cart) {
        db.sql("DELETE FROM cart_item WHERE cart_id=?").param(cart).update();
        db.sql("UPDATE cart SET version=version+1 WHERE id=?").param(cart).update();
    }
}
