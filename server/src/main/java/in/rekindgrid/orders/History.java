package in.rekindgrid.orders;

import in.rekindgrid.Problem;
import java.time.OffsetDateTime;
import java.util.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;

@Service
@Transactional(readOnly=true,isolation=Isolation.REPEATABLE_READ)
class History {
    private final JdbcClient db;
    History(JdbcClient db) {this.db=db;}

    record Summary(UUID id,String status,String addressCode,long totalPaise,long version,
                   OffsetDateTime createdAt,OffsetDateTime expiresAt,int deviceCount) {}
    record Line(int id,String model,String cpu,int ramGb,int ssdGb,int hddGb,int health,String grade,long pricePaise) {}
    record Event(long seq,String status,OffsetDateTime createdAt) {}
    record Payment(UUID id,String method,String outcome,OffsetDateTime createdAt) {}
    record Detail(UUID id,String status,String addressCode,long totalPaise,long version,OffsetDateTime createdAt,
                  OffsetDateTime expiresAt,OffsetDateTime serverTime,List<Line> lines,List<Event> events,List<Payment> payments) {}

    private static final String SELECT="""
        SELECT o.id,o.status::text AS status,o.demo_address AS address_code,o.total_paise,o.version,
            o.created_at,o.expires_at,(SELECT count(*)::int FROM order_line l WHERE l.order_id=o.id) AS device_count
        FROM orders o
        """;

    List<Summary> buyer(UUID buyer) {
        return db.sql(SELECT+" WHERE o.buyer_id=? ORDER BY o.created_at DESC,o.id").param(buyer).query(Summary.class).list();
    }

    List<Summary> queue(String status) {
        if (!List.of("","PAID","PACKED","SHIPPED").contains(status)) throw new Problem(422,"INVALID_INPUT");
        return db.sql(SELECT+"""
            WHERE o.status IN ('PAID','PACKED','SHIPPED') AND (?='' OR o.status::text=?)
            ORDER BY o.created_at,o.id
            """).params(status,status).query(Summary.class).list();
    }

    Detail detail(UUID id,UUID buyer) {
        var query=db.sql(SELECT+" WHERE o.id=?"+(buyer==null?"":" AND o.buyer_id=?")).param(id);
        if (buyer!=null) query.param(buyer);
        var order=query.query(Summary.class).optional().orElseThrow(() -> new Problem(404,"NOT_FOUND"));
        var lines=db.sql("""
            SELECT device_id AS id,snapshot_json->>'model' AS model,snapshot_json->>'cpu' AS cpu,
                (snapshot_json->>'ramGb')::int AS ram_gb,(snapshot_json->>'ssdGb')::int AS ssd_gb,coalesce((snapshot_json->>'hddGb')::int,0) AS hdd_gb,
                (snapshot_json->>'health')::int AS health,snapshot_json->>'grade' AS grade,price_paise
            FROM order_line WHERE order_id=? ORDER BY price_paise,device_id
            """).param(id).query(Line.class).list();
        var events=db.sql("SELECT seq,status::text AS status,created_at FROM order_event WHERE order_id=? ORDER BY seq")
            .param(id).query(Event.class).list();
        var payments=db.sql("""
            SELECT id,method,outcome,created_at FROM attempt WHERE order_id=?
            ORDER BY created_at DESC,id
            """).param(id).query(Payment.class).list();
        OffsetDateTime now=db.sql("SELECT clock_timestamp()").query((rs,n)->rs.getObject(1,OffsetDateTime.class)).single();
        return new Detail(id,order.status(),order.addressCode(),order.totalPaise(),order.version(),order.createdAt(),
            order.expiresAt(),now,lines,events,payments);
    }
}
