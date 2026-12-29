package in.rekindgrid.catalogue;

import java.util.List;
import java.util.Locale;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;

@Service
class StockReader implements AvailableStock {
    private static final String SELECT = """
        SELECT d.id, d.model_id, m.name AS model, m.cpu, d.ram_gb, d.ssd_gb, d.health, d.grade,
               d.price_paise, d.active_order_id IS NULL AS available
        """;
    private static final String FROM = " FROM device d JOIN model m ON m.id = d.model_id ";
    private static final String FILTER = """
        WHERE d.active_order_id IS NULL AND d.ram_gb >= :ram AND d.health >= :health
        AND (:q = '' OR strpos(lower(m.name), :q) > 0 OR strpos(lower(m.cpu), :q) > 0
             OR (:byId AND d.id::text = ltrim(:q, '#'))
             OR (length(:q) >= 3 AND lower(m.name) % :q))
        """;
    private final JdbcClient db;
    StockReader(JdbcClient db) { this.db = db; }


    @Override
    public List<Device> eligible(int ram, int health, String q) {
        return db.sql(SELECT + FROM + FILTER + " ORDER BY d.price_paise,d.id")
            .param("q",q.strip().toLowerCase(Locale.ROOT)).param("ram",ram)
            .param("health",health).param("byId",false).query(Device.class).list();
    }

    Page list(String q, int ram, int health, int page, int size) {
        var params = java.util.Map.of("q", q.strip().toLowerCase(Locale.ROOT), "ram", ram, "health", health, "byId", true);
        long total = db.sql("SELECT count(*)" + FROM + FILTER).params(params).query(Long.class).single();
        var items = db.sql(SELECT + FROM + FILTER + " ORDER BY d.price_paise,d.id LIMIT :size OFFSET :offset")
            .params(params).param("size",size).param("offset",(long)page * size).query(Device.class).list();
        return new Page(items,total,page,size);
    }


    java.util.Optional<Device> passport(int id) {
        return db.sql(SELECT + FROM + " WHERE d.id = ?").param(id).query(Device.class).optional();
    }
}
