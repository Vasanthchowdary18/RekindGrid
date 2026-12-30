package in.rekindgrid.catalogue;

import in.rekindgrid.Destination;
import in.rekindgrid.Problem;
import in.rekindgrid.identity.Actors;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.security.Principal;
import java.util.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1")
class ShopController {
    private final Actors actors;
    private final JdbcClient db;
    ShopController(Actors actors,JdbcClient db) { this.actors=actors; this.db=db; }

    record Shop(int id, String name, String pin, long units, boolean demo,String approval) {}
    record Registration(@NotBlank @Size(max=64) String name,@NotNull @Pattern(regexp=Destination.PIN) String pin) {}
    record Unit(int id,String model,String cpu,long pricePaise,boolean listed,boolean locked,long version) {}
    record Dashboard(List<Shop> shops,List<Unit> inventory) {}
    record Listing(@NotBlank @Pattern(regexp="[a-zA-Z0-9-]{1,40}") String brand,
                   @NotBlank @Size(max=100) String model,@NotBlank @Size(max=100) String cpu,
                   @Min(1) @Max(512) int ram,@Min(1) @Max(32768) int ssd,
                   @Min(0) @Max(100) int health,@NotNull @Pattern(regexp="Good|Excellent") String grade,
                   @Min(1) @Max(10000000) long price) {}
    record Change(@NotNull Boolean listed,@Min(1) @Max(10000000) long price,
                  @NotNull @PositiveOrZero Long version) {}

    private static final String SHOPS="""
        SELECT s.id,s.name,s.pin,count(d.id) AS units,s.owner_id IS NULL AS demo,s.approval
        FROM shop s LEFT JOIN device d ON d.shop_id=s.id AND d.listed AND d.active_order_id IS NULL
        """;

    @GetMapping("/shops")
    List<Shop> directory() {
        return db.sql(SHOPS+" WHERE s.approval='APPROVED' GROUP BY s.id ORDER BY s.name,s.id").query(Shop.class).list();
    }

    @GetMapping("/profile/shop")
    Dashboard dashboard(Principal user) {
        UUID owner=actors.require(user,"BUYER");
        var shops=db.sql(SHOPS+" WHERE s.owner_id=? GROUP BY s.id").param(owner).query(Shop.class).list();
        var units=db.sql("""
            SELECT d.id,m.name AS model,m.cpu,d.price_paise,d.listed,
                   d.active_order_id IS NOT NULL AS locked,d.version
            FROM device d JOIN shop s ON s.id=d.shop_id JOIN model m ON m.id=d.model_id
            WHERE s.owner_id=? ORDER BY d.id DESC
            """).param(owner).query(Unit.class).list();
        return new Dashboard(shops,units);
    }

    @PostMapping("/profile/shop")
    boolean register(Principal user,@Valid @RequestBody Registration form) {
        int n=db.sql("INSERT INTO shop(owner_id,name,pin) VALUES (?,?,?) ON CONFLICT DO NOTHING")
            .params(actors.require(user,"BUYER"),form.name().strip(),form.pin()).update();
        if (n!=1) throw new Problem(409,"SHOP_EXISTS");
        return true;
    }

    @Transactional
    @PostMapping("/profile/shop/units")
    int publish(Principal user,@Valid @RequestBody Listing input) {
        int shop=db.sql("SELECT id FROM shop WHERE owner_id=? AND approval='APPROVED'")
            .param(actors.require(user,"BUYER")).query(Integer.class).optional()
            .orElseThrow(()->new Problem(403,"SHOP_REQUIRED"));
        String model=input.brand().strip()+" "+input.model().strip();
        String cpu=input.cpu().strip();
        db.sql("INSERT INTO model(name,cpu) VALUES (?,?) ON CONFLICT DO NOTHING").params(model,cpu).update();
        return db.sql("""
            INSERT INTO device(id,shop_id,model_id,brand,ram_gb,ssd_gb,health,grade,price_paise)
            SELECT nextval('seller_unit_id'),?,id,?,?,?,?,?,? FROM model WHERE name=? AND cpu=?
            RETURNING id
            """).params(shop,input.brand().toLowerCase(Locale.ROOT),input.ram(),input.ssd(),input.health(),
                input.grade(),input.price()*100,model,cpu).query(Integer.class).single();
    }

    @PutMapping("/profile/shop/units/{id}")
    boolean change(Principal user,@PathVariable int id,@Valid @RequestBody Change input) {
        int n=db.sql("""
            UPDATE device d SET price_paise=?,listed=?,version=d.version+1
            FROM shop s WHERE s.id=d.shop_id AND s.owner_id=? AND s.approval='APPROVED' AND d.id=?
                AND d.active_order_id IS NULL AND d.version=?
            """).params(input.price()*100,input.listed(),actors.require(user,"BUYER"),id,input.version()).update();
        if (n!=1) throw new Problem(409,"STOCK_CHANGED");
        return true;
    }
}
