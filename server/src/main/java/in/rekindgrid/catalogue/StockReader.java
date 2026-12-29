package in.rekindgrid.catalogue;

import java.util.List;
import java.util.Locale;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;

@Service
class StockReader implements AvailableStock {
    private static final String SELECT = """
        SELECT d.id, d.model_id, m.name AS model, m.cpu, d.ram_gb, d.ssd_gb, d.health, d.grade,
               d.price_paise, d.listed AND d.active_order_id IS NULL AS available, d.brand,d.hdd_gb,d.gpu,d.screen,d.os,
               d.shop_id, s.name AS shop_name, s.pin AS shop_pin
        """;
    private static final String FROM = " FROM device d JOIN model m ON m.id = d.model_id LEFT JOIN shop s ON s.id=d.shop_id ";
    private static final String FILTER = """
        WHERE d.listed AND d.active_order_id IS NULL AND d.ram_gb >= :ram AND d.health >= :health
        AND (:q = '' OR strpos(lower(m.name), :q) > 0 OR strpos(lower(m.cpu), :q) > 0
             OR strpos(lower(d.gpu), :q) > 0 OR (:byId AND d.id::text = ltrim(:q, '#'))
             OR (:byId AND NOT EXISTS (
                SELECT 1 FROM unnest(string_to_array(:q,' ')) word
                WHERE strpos(lower(concat_ws(' ',m.name,m.cpu,d.gpu,d.os,d.brand)),word)=0))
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

    Page list(String q, int ram, int health, int page, int size, String brand, long maxPrice, int ssd, String sort, int shop, String grade) {
        String filter = FILTER + """
            AND (:brand='' OR d.brand=:brand OR (d.brand='' AND lower(split_part(m.name,' ',1))=:brand))
            AND (:shop=0 OR d.shop_id=:shop) AND (:grade='' OR d.grade=:grade)
            AND (:budget=0 OR d.price_paise<=:budget) AND d.ssd_gb>=:ssd
            """;
        String order = switch(sort) {
            case "high" -> "d.price_paise DESC,d.id";
            case "ram" -> "d.ram_gb DESC,d.price_paise,d.id";
            case "battery" -> "d.health DESC,d.price_paise,d.id";
            default -> "d.price_paise,d.id";
        };
        var params = java.util.Map.of("q", q.strip().toLowerCase(Locale.ROOT), "ram", ram, "health", health, "byId", true,
            "brand",brand.toLowerCase(Locale.ROOT),"budget",maxPrice*100,"ssd",ssd,"shop",shop,"grade",grade);
        long total = db.sql("SELECT count(*)" + FROM + filter).params(params).query(Long.class).single();
        var items = db.sql(SELECT + FROM + filter + " ORDER BY " + order + " LIMIT :size OFFSET :offset")
            .params(params).param("size",size).param("offset",(long)page * size).query(Device.class).list();
        return new Page(items,total,page,size);
    }


    List<Device> history(java.util.UUID buyer, String kind) {
        return db.sql(SELECT + FROM + """
            JOIN buyer_interest b ON b.device_id=d.id
            WHERE b.buyer_id=? AND b.kind=? ORDER BY b.added DESC,d.id
            """).params(buyer,kind).query(Device.class).list();
    }

    List<Device> suggestions(java.util.UUID buyer) {
        return db.sql(SELECT + FROM + """
            JOIN (
                SELECT x.brand,x.price_paise,x.ram_gb
                FROM buyer_interest b JOIN device x ON x.id=b.device_id
                WHERE b.buyer_id=? ORDER BY b.kind='saved' DESC,b.added DESC LIMIT 1
            ) ref ON true
            WHERE d.listed AND d.active_order_id IS NULL
              AND NOT EXISTS (SELECT 1 FROM buyer_interest b WHERE b.buyer_id=? AND b.device_id=d.id)
            ORDER BY (d.brand=ref.brand) DESC, (d.ram_gb>=ref.ram_gb) DESC,
                     abs(d.price_paise-ref.price_paise),d.id LIMIT 3
            """).params(buyer,buyer).query(Device.class).list();
    }

    java.util.Optional<Device> passport(int id) {
        return db.sql(SELECT + FROM + " WHERE d.id = ?").param(id).query(Device.class).optional();
    }
}
