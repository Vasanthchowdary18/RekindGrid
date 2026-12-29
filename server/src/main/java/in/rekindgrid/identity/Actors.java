package in.rekindgrid.identity;

import in.rekindgrid.Problem;
import java.security.Principal;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;

@Service
public class Actors {
    private final JdbcClient db;
    Actors(JdbcClient db) { this.db = db; }

    public UUID require(Principal user, String role) {
        if (user == null) throw new Problem(401,"SIGN_IN_REQUIRED");
        return db.sql("SELECT id FROM account WHERE email=? AND role=?")
            .params(user.getName(),role).query(UUID.class).optional()
            .orElseThrow(() -> new Problem(403,"FORBIDDEN"));
    }
}
