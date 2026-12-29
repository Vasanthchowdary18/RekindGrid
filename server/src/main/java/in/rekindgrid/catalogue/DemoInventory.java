package in.rekindgrid.catalogue;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
@Profile("demo")
class DemoInventory implements ApplicationRunner {
    private final JdbcClient db;
    DemoInventory(JdbcClient db) { this.db = db; }

    @Override
    @Transactional(rollbackFor = IOException.class)
    public void run(ApplicationArguments args) throws IOException {
        if (!args.containsOption("fixture-only")) loadMarket();
        loadFixture();
        // Demo stock is distributed across the ten seeded pickup areas only.
        db.sql("""
            UPDATE device SET shop_id=1+mod(id/2,10) WHERE shop_id IS NULL
              AND (id BETWEEN 101 AND 124 OR id BETWEEN 2000000 AND 2006933)
            """).update();
    }

    private void loadMarket() throws IOException {
        var market = new ClassPathResource("laptops.json").getContentAsString(StandardCharsets.UTF_8);
        db.sql("""
            CREATE TEMP TABLE market ON COMMIT DROP AS
            SELECT * FROM jsonb_to_recordset(CAST(? AS jsonb)) AS x(
              id int, name text, brand text, cpu text, ram int, ssd int, hdd int,
              gpu text, screen text, os text, price bigint)
            """).param(market).update();
        db.sql("INSERT INTO model(name,cpu) SELECT DISTINCT name,cpu FROM market ON CONFLICT DO NOTHING").update();
        db.sql("""
            INSERT INTO device(id,model_id,ram_gb,ssd_gb,health,grade,price_paise,brand,hdd_gb,gpu,screen,os)
            SELECT x.id,m.id,x.ram,x.ssd,80+x.id%21,
                   CASE WHEN x.id%2=0 THEN 'Excellent' ELSE 'Good' END,
                   x.price,x.brand,x.hdd,x.gpu,x.screen,x.os
            FROM market x JOIN model m USING(name,cpu)
            ON CONFLICT (id) DO NOTHING
            """).update();
    }

    private void loadFixture() throws IOException {
        var csv = new ClassPathResource("Inventory.csv").getContentAsString(StandardCharsets.UTF_8);
        // The supplied fixture has eight simple fields and no quoted commas.
        for (String line : csv.lines().skip(1).filter(s -> !s.isBlank()).toList()) {
            String[] row = line.split(",", -1);
            if (row.length != 8) throw new IOException("Invalid inventory row");
            db.sql("INSERT INTO model(name,cpu) VALUES (?,?) ON CONFLICT DO NOTHING")
                .params(row[1],row[2]).update();
            db.sql("""
                INSERT INTO device(id,model_id,ram_gb,ssd_gb,health,grade,price_paise)
                SELECT ?,id,?,?,?,?,? FROM model WHERE name=? AND cpu=?
                ON CONFLICT (id) DO NOTHING
                """).params(Integer.valueOf(row[0]), Integer.valueOf(row[3]), Integer.valueOf(row[4]),
                    Integer.valueOf(row[5]), row[6], Long.valueOf(row[7]), row[1], row[2]).update();
        }
    }
}
