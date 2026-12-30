package in.rekindgrid.orders;

import in.rekindgrid.Problem;
import in.rekindgrid.identity.Actors;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.security.Principal;
import java.util.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1")
class Operations {
    private final Actors actors;
    private final JdbcClient db;
    Operations(Actors actors,JdbcClient db) { this.actors=actors; this.db=db; }

    record Review(@Min(1) @Max(5) int stars,@NotBlank @Size(max=500) String comment) {}
    record Reason(@NotNull @Pattern(regexp="DAMAGED|INCORRECT|FAULTY|OTHER") String reason) {}
    record Decision(@NotNull @Pattern(regexp="APPROVED|REJECTED|REFUNDED") String state) {}
    record Application(int id,String name,String pin) {}
    record Case(UUID orderId,String reason,String state,long totalPaise,UUID refundId) {}
    record Post(UUID orderId,int deviceId,String model,int stars,String comment) {}
    record Overview(List<Application> shops,List<Case> returns,List<Post> reviews,long refundedPaise) {}
    record Support(List<Integer> reviewed,List<Case> returns) {}

    private static final String CASES="""
        SELECT c.order_id,c.reason,c.state,o.total_paise,c.refund_id
        FROM return_case c JOIN orders o ON o.id=c.order_id
        """;

    private void delivered(Principal user,UUID id) {
        UUID buyer=actors.require(user,"BUYER");
        if (!db.sql("SELECT EXISTS(SELECT 1 FROM orders WHERE id=? AND buyer_id=? AND status='DELIVERED')")
            .params(id,buyer).query(Boolean.class).single()) throw new Problem(404,"NOT_DELIVERED");
    }

    private boolean changed(int rows) {
        if (rows!=1) throw new Problem(409,"ALREADY_PROCESSED");
        return true;
    }

    @GetMapping("/orders/{id}/support")
    Support support(Principal user,@PathVariable UUID id) {
        delivered(user,id);
        return new Support(db.sql("SELECT device_id FROM product_review WHERE order_id=?")
            .param(id).query(Integer.class).list(),db.sql(CASES+" WHERE c.order_id=?").param(id).query(Case.class).list());
    }

    @PostMapping("/orders/{id}/reviews/{device}")
    boolean review(Principal user,@PathVariable UUID id,@PathVariable int device,@Valid @RequestBody Review body) {
        delivered(user,id);
        return changed(db.sql("""
            INSERT INTO product_review(order_id,device_id,stars,comment)
            SELECT order_id,device_id,?,? FROM order_line WHERE order_id=? AND device_id=?
            ON CONFLICT DO NOTHING
            """).params(body.stars(),body.comment().strip(),id,device).update());
    }

    @GetMapping("/reviews/{device}")
    List<Review> reviews(@PathVariable int device) {
        return db.sql("""
            SELECT r.stars,r.comment FROM product_review r JOIN device d ON d.id=r.device_id
            WHERE d.model_id=(SELECT model_id FROM device WHERE id=?) AND hidden_by IS NULL
            ORDER BY r.created_at DESC LIMIT 30
            """).param(device).query(Review.class).list();
    }

    @PostMapping("/orders/{id}/returns")
    boolean request(Principal user,@PathVariable UUID id,@Valid @RequestBody Reason body) {
        delivered(user,id);
        return changed(db.sql("INSERT INTO return_case(order_id,reason) VALUES (?,?) ON CONFLICT DO NOTHING")
            .params(id,body.reason()).update());
    }

    @GetMapping("/staff/admin")
    Overview overview(Principal user) {
        actors.require(user,"STAFF");
        return new Overview(
            db.sql("SELECT id,name,pin FROM shop WHERE approval='PENDING' ORDER BY id LIMIT 100").query(Application.class).list(),
            db.sql(CASES+" ORDER BY c.state IN ('REQUESTED','APPROVED') DESC,c.requested_at DESC LIMIT 100").query(Case.class).list(),
            db.sql("""
                SELECT r.order_id,r.device_id,m.name AS model,r.stars,r.comment FROM product_review r
                JOIN device d ON d.id=r.device_id JOIN model m ON m.id=d.model_id
                WHERE r.hidden_by IS NULL ORDER BY r.created_at DESC LIMIT 100
                """).query(Post.class).list(),
            db.sql("SELECT coalesce(sum(total_paise),0) FROM orders JOIN return_case ON id=order_id WHERE state='REFUNDED'")
                .query(Long.class).single());
    }

    @PatchMapping("/staff/shops/{id}")
    boolean decide(Principal user,@PathVariable int id,@Valid @RequestBody Decision body) {
        UUID staff=actors.require(user,"STAFF");
        if (body.state().equals("REFUNDED")) throw new Problem(422,"INVALID_DECISION");
        return changed(db.sql("""
            UPDATE shop SET approval=?,decided_by=?,decided_at=now()
            WHERE id=? AND approval='PENDING' AND owner_id<>?
            """).params(body.state(),staff,id,staff).update());
    }

    @PatchMapping("/staff/returns/{id}")
    boolean process(Principal user,@PathVariable UUID id,@Valid @RequestBody Decision body) {
        UUID staff=actors.require(user,"STAFF");
        if (body.state().equals("REFUNDED")) {
            return changed(db.sql("""
                UPDATE return_case SET state='REFUNDED',refunded_by=?,refunded_at=now(),refund_id=?
                WHERE order_id=? AND state='APPROVED'
                """).params(staff,UUID.randomUUID(),id).update());
        }
        return changed(db.sql("""
            UPDATE return_case SET state=?,decided_by=?,decided_at=now()
            WHERE order_id=? AND state='REQUESTED'
            """).params(body.state(),staff,id).update());
    }

    @DeleteMapping("/staff/reviews/{id}/{device}")
    boolean hide(Principal user,@PathVariable UUID id,@PathVariable int device) {
        return changed(db.sql("UPDATE product_review SET hidden_by=? WHERE order_id=? AND device_id=? AND hidden_by IS NULL")
            .params(actors.require(user,"STAFF"),id,device).update());
    }
}
