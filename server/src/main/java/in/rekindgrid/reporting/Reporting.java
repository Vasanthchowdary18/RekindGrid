package in.rekindgrid.reporting;

import in.rekindgrid.identity.Actors;
import java.security.Principal;
import java.time.OffsetDateTime;
import java.util.*;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.transaction.annotation.*;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.bind.annotation.*;

@RestController
class Reporting {
    private final Actors actors;
    private final JdbcClient db;
    private final TransactionTemplate tx;
    Reporting(Actors actors,JdbcClient db,TransactionTemplate tx) {
        this.actors=actors;
        this.db=db;
        this.tx=tx;
    }

    record Work(UUID id,UUID eventId) {}
    record Count(String status,long count) {}
    record Report(List<Count> counts,long paidPaise,OffsetDateTime asOf,long pending,long parked) {}

    @Scheduled(fixedDelay=1500)
    void deliver() {
        tx.executeWithoutResult(transaction -> {
            var work=db.sql("""
                SELECT id,event_id FROM outbox WHERE sent_at IS NULL AND available_at<=clock_timestamp()
                ORDER BY available_at LIMIT 20 FOR UPDATE SKIP LOCKED
                """).query(Work.class).list();
            for (Work job:work) {
                Object savepoint=transaction.createSavepoint();
                try {
                    project(job);
                } catch (DataAccessException failure) {
                    transaction.rollbackToSavepoint(savepoint);
                    db.sql("""
                        UPDATE outbox SET tries=tries+1,available_at=clock_timestamp()+
                          CASE tries WHEN 0 THEN interval '5 seconds' WHEN 1 THEN interval '30 seconds'
                          WHEN 2 THEN interval '120 seconds' WHEN 3 THEN interval '600 seconds' ELSE NULL END
                        WHERE id=?
                        """).param(job.id()).update();
                } finally {
                    transaction.releaseSavepoint(savepoint);
                }
            }
        });
    }

    private void project(Work job) {
        int first=db.sql("INSERT INTO processed(event_id,consumer) VALUES (?,'report') ON CONFLICT DO NOTHING")
            .param(job.eventId()).update();
        if (first>0) db.sql("""
            INSERT INTO report_projection(order_id,last_seq,status,total_paise)
            SELECT (payload->>'orderId')::uuid,(payload->>'seq')::bigint,
                (payload->>'status')::order_status,(payload->>'totalPaise')::bigint FROM outbox WHERE id=?
            ON CONFLICT (order_id) DO UPDATE SET last_seq=excluded.last_seq,status=excluded.status,
                total_paise=excluded.total_paise WHERE report_projection.last_seq<excluded.last_seq
            """).param(job.id()).update();
        db.sql("UPDATE outbox SET sent_at=clock_timestamp() WHERE id=?").param(job.id()).update();
    }

    @GetMapping("/api/v1/staff/report")
    @Transactional(readOnly=true,isolation=Isolation.REPEATABLE_READ)
    Report report(Principal principal) {
        actors.require(principal,"STAFF");
        var counts=db.sql("""
            SELECT state::text AS status,count(p.order_id) AS count
            FROM unnest(enum_range(NULL::order_status)) AS state
            LEFT JOIN report_projection p ON p.status=state GROUP BY state ORDER BY state
            """).query(Count.class).list();
        long total=db.sql("""
            SELECT coalesce(sum(total_paise),0) FROM report_projection
            WHERE status IN ('PAID','PACKED','SHIPPED','DELIVERED')
            """).query(Long.class).single();
        return db.sql("""
            SELECT coalesce(max(sent_at),current_timestamp) AS stamp,
              count(*) FILTER (WHERE sent_at IS NULL) AS pending,
              count(*) FILTER (WHERE sent_at IS NULL AND available_at IS NULL) AS parked FROM outbox
            """).query((r,n)->new Report(counts,total,r.getObject("stamp",OffsetDateTime.class),
                r.getLong("pending"),r.getLong("parked"))).single();
    }
}
