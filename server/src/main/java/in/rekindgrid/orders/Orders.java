package in.rekindgrid.orders;

import in.rekindgrid.Problem;
import in.rekindgrid.Writes;
import in.rekindgrid.cart.Carts;
import java.time.Instant;
import java.util.*;
import java.util.function.Supplier;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.ApplicationArguments;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

@Service
class Orders implements ApplicationRunner {
    private final JdbcClient db;
    private final Carts carts;
    private final Writes writes;
    Orders(JdbcClient db,Carts carts,Writes writes) {
        this.db=db;
        this.carts=carts;
        this.writes=writes;
    }

    record Result(UUID id, String status, UUID attemptId, String outcome) {}
    private record Lock(String status, long version, boolean expired) {}
    private record Key(String bodyHash, UUID resultId, int responseCode) {}

    // The key is claimed before taking cart or order locks. A conflicting insert
    // waits for its transaction to finish, then reads the committed result.
    private Result once(UUID actor,String operation,UUID key,String body,Supplier<Result> work) {
        int inserted = db.sql("""
            INSERT INTO request_key(actor_id,operation,key,body_hash) VALUES (?,?,?,?)
            ON CONFLICT DO NOTHING
            """).params(actor,operation,key,body).update();
        if (inserted==0) {
            Key recorded = db.sql("""
                SELECT body_hash,result_id,response_code FROM request_key
                WHERE actor_id=? AND operation=? AND key=?
                """).params(actor,operation,key).query(Key.class).single();
            if (!body.equals(recorded.bodyHash())) throw new Problem(409,"KEY_REUSED");
            if (recorded.responseCode()==409) return new Result(recorded.resultId(),"EXPIRED",null,null);
            if (operation.equals("reserve")) return new Result(recorded.resultId(),"HELD",null,null);
            return db.sql("""
                SELECT order_id AS id,CASE WHEN outcome='APPROVE' THEN 'PAID' ELSE 'HELD' END AS status,
                       id AS attempt_id,outcome FROM attempt WHERE id=?
                """).param(recorded.resultId()).query(Result.class).single();
        }
        Result result=work.get();
        int code=result.status().equals("EXPIRED") ? 409 : operation.equals("reserve") ? 201 : 200;
        db.sql("""
            UPDATE request_key SET result_id=?,response_code=?
            WHERE actor_id=? AND operation=? AND key=?
            """).params(result.attemptId()==null?result.id():result.attemptId(),code,actor,operation,key).update();
        return result;
    }

    Result reserve(UUID buyer,UUID key,long version,String address) {
        return writes.run(() -> once(buyer,"reserve",key,version+":"+address,() -> {
            var cart=carts.forCheckout(buyer,version);
            UUID id=UUID.randomUUID();
            db.sql("""
                INSERT INTO orders(id,buyer_id,demo_address,total_paise,status,created_at,expires_at)
                SELECT ?,?,?,?,'HELD',t,t+interval '600 seconds' FROM (SELECT clock_timestamp() t) stamp
                """).params(id,buyer,address,cart.totalPaise()).update();
            db.sql("""
                INSERT INTO order_line(order_id,device_id,price_paise,snapshot_json)
                SELECT ?,d.id,d.price_paise,jsonb_build_object('model',m.name,'cpu',m.cpu,'ramGb',d.ram_gb,
                    'ssdGb',d.ssd_gb,'hddGb',d.hdd_gb,'health',d.health,'grade',d.grade)
                FROM cart_item c JOIN device d ON d.id=c.device_id JOIN model m ON m.id=d.model_id
                WHERE c.cart_id=?
                """).params(id,cart.id()).update();
            int owned=db.sql("""
                UPDATE device SET active_order_id=?,version=version+1 WHERE listed AND active_order_id IS NULL
                AND id IN (SELECT device_id FROM order_line WHERE order_id=?)
                """).params(id,id).update();
            if (owned!=cart.items().size()) throw new Problem(409,"STOCK_CHANGED");
            event(id,buyer);
            carts.clear(cart.id());
            return new Result(id,"HELD",null,null);
        }));
    }

    private Lock lock(UUID id,UUID buyer) {
        var sql=db.sql("SELECT id FROM orders WHERE id=?"+(buyer==null?"":" AND buyer_id=?")+" FOR UPDATE").param(id);
        if (buyer!=null) sql.param(buyer);
        if (sql.query(UUID.class).optional().isEmpty()) throw new Problem(404,"NOT_FOUND");
        return db.sql("SELECT status::text AS status,version,clock_timestamp()>=expires_at AS expired FROM orders WHERE id=?")
            .param(id).query(Lock.class).single();
    }

    Result pay(UUID buyer,UUID id,UUID key,String outcome,String method) {
        // Keep the original replay key for clients that omit the method.
        String fingerprint=id+":"+outcome+(method==null?"":":"+method);
        return writes.run(() -> once(buyer,"pay",key,fingerprint,() -> {
            Lock order=lock(id,buyer);
            if (order.status().equals("EXPIRED")) return new Result(id,"EXPIRED",null,null);
            if (!order.status().equals("HELD")) throw new Problem(409,"ORDER_CHANGED");
            if (order.expired()) return transition(id,"EXPIRED",null);
            UUID attempt=UUID.randomUUID();
            db.sql("INSERT INTO attempt(id,order_id,outcome,method) VALUES (?,?,?,?)").params(attempt,id,outcome,method==null?"DEMO":method).update();
            if (outcome.equals("APPROVE")) transition(id,"PAID",buyer);
            return new Result(id,outcome.equals("APPROVE")?"PAID":"HELD",attempt,outcome);
        }));
    }

    Result cancel(UUID buyer,UUID id,long version) {
        return writes.run(() -> {
            Lock order=lock(id,buyer);
            if (!order.status().equals("HELD") || order.version()!=version) throw new Problem(409,"ORDER_CHANGED");
            return order.expired()?transition(id,"EXPIRED",null):transition(id,"CANCELLED",buyer);
        });
    }

    private static final Map<String,String> NEXT=Map.of("PAID","PACKED","PACKED","SHIPPED","SHIPPED","DELIVERED");
    Result advance(UUID staff,UUID id,long version,String next) {
        return writes.run(() -> {
            Lock order=lock(id,null);
            if (order.version()!=version || !next.equals(NEXT.get(order.status()))) throw new Problem(409,"ORDER_CHANGED");
            return transition(id,next,staff);
        });
    }

    private Result transition(UUID id,String status,UUID actor) {
        if (status.equals("CANCELLED") || status.equals("EXPIRED")) {
            db.sql("SELECT id FROM device WHERE active_order_id=? ORDER BY id FOR UPDATE")
                .param(id).query(Integer.class).list();
            db.sql("UPDATE device SET active_order_id=NULL,version=version+1 WHERE active_order_id=?").param(id).update();
        }
        db.sql("UPDATE orders SET status=CAST(? AS order_status),version=version+1 WHERE id=?").params(status,id).update();
        event(id,actor);
        return new Result(id,status,null,null);
    }

    private void event(UUID id,UUID actor) {
        UUID event=UUID.randomUUID();
        db.sql("""
            INSERT INTO order_event(id,order_id,seq,status,actor_id,created_at)
            SELECT ?,id,version+1,status,CAST(? AS uuid),clock_timestamp() FROM orders WHERE id=?
            """).param(event).param(actor).param(id).update();
        db.sql("""
            INSERT INTO outbox(id,event_id,payload)
            SELECT ?,?,jsonb_build_object('orderId',id,'seq',version+1,'status',status,'totalPaise',total_paise)
            FROM orders WHERE id=?
            """).params(UUID.randomUUID(),event,id).update();
    }

    @Override
    public void run(ApplicationArguments args) { expire(); }

    @Scheduled(fixedDelay=15000,initialDelay=15000)
    void expire() {
        boolean more;
        do {
            more=writes.run(() -> {
                var id=db.sql("""
                    SELECT id FROM orders WHERE status='HELD' AND expires_at<=clock_timestamp()
                    ORDER BY expires_at LIMIT 1 FOR UPDATE SKIP LOCKED
                    """).query(UUID.class).optional();
                id.ifPresent(value -> transition(value,"EXPIRED",null));
                return id.isPresent();
            });
        } while (more);
    }
}
