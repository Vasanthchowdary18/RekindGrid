package in.rekindgrid.identity;

import in.rekindgrid.Problem;
import java.time.Instant;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.stereotype.Service;

@Service
public class FirebaseLogin {
    record Config(String apiKey, String projectId, String authDomain, String appId) {}
    private final Config config;
    private final JwtDecoder decoder;
    private final JdbcClient db;

    FirebaseLogin(JdbcClient db, @Value("${rg.firebase.project:}") String project,
                  @Value("${rg.firebase.key:}") String key, @Value("${rg.firebase.app:}") String app) {
        this.db=db;
        if (project.isBlank() && key.isBlank() && app.isBlank()) {
            config=null;
            decoder=null;
            return;
        }
        if (!project.matches("[a-z][a-z0-9-]{4,28}[a-z0-9]") || key.isBlank() || app.isBlank())
            throw new IllegalArgumentException("Check Firebase web configuration");
        config=new Config(key,project,project+".firebaseapp.com",app);
        var jwt=NimbusJwtDecoder.withJwkSetUri(
            "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com").build();
        jwt.setJwtValidator(JwtValidators.createDefaultWithIssuer("https://securetoken.google.com/"+project));
        decoder=jwt;
    }

    public String policy() {
        return config==null ? "" : " script-src 'self' https://apis.google.com; frame-src https://"+
            config.authDomain()+"; connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://"+
            config.authDomain()+";";
    }

    Config config() { return config; }

    private Jwt verified(String token) {
        if (decoder==null) throw new Problem(503,"GOOGLE_DISABLED");
        try {
            return decoder.decode(token);
        } catch (JwtException | IllegalArgumentException e) {
            throw new Problem(401,"INVALID_GOOGLE_TOKEN");
        }
    }

    String authenticate(String token) {
        return buyer(verified(token), null);
    }

    void link(String token, String currentEmail) {
        buyer(verified(token), Objects.requireNonNull(currentEmail));
    }

    private String buyer(Jwt jwt, String currentEmail) {
        Instant now=Instant.now();
        if (!List.of(config.projectId()).equals(jwt.getAudience()) ||
            jwt.getExpiresAt()==null || !jwt.getExpiresAt().isAfter(now) ||
            jwt.getIssuedAt()==null || jwt.getIssuedAt().isAfter(now) ||
            !(jwt.getClaims().get("auth_time") instanceof Number time) ||
            time.longValue()>now.getEpochSecond() || time.longValue()<now.getEpochSecond()-300 ||
            jwt.getSubject()==null || jwt.getSubject().isBlank() || jwt.getSubject().length()>128 ||
            !(jwt.getClaims().get("firebase") instanceof Map<?,?> meta) ||
            !"google.com".equals(meta.get("sign_in_provider")) || meta.containsKey("tenant") ||
            !Boolean.TRUE.equals(jwt.getClaims().get("email_verified")) ||
            !(jwt.getClaims().get("email") instanceof String address) || !address.contains("@") || address.length()>254)
            throw new Problem(401,"INVALID_GOOGLE_TOKEN");

        String email=address.strip().toLowerCase(Locale.ROOT);
        String id=config.projectId()+":"+jwt.getSubject();
        if (currentEmail != null) {
            if (!currentEmail.equals(email)) throw new Problem(409,"GOOGLE_EMAIL_MISMATCH");
            try {
                int changed=db.sql("""
                    UPDATE account SET firebase_id=?
                    WHERE email=? AND role='BUYER' AND password_hash IS NOT NULL
                      AND (firebase_id IS NULL OR firebase_id=?)
                    """).params(id,email,id).update();
                if (changed!=1) throw new Problem(409,"ACCOUNT_CONFLICT");
            } catch (org.springframework.dao.DuplicateKeyException conflict) {
                throw new Problem(409,"ACCOUNT_CONFLICT");
            }
            return email;
        }
        db.sql("INSERT INTO account(id,email,firebase_id) VALUES (?,?,?) ON CONFLICT DO NOTHING")
            .params(UUID.randomUUID(),email,id).update();
        return db.sql("SELECT email FROM account WHERE firebase_id=? AND email=? AND role='BUYER'")
            .params(id,email).query(String.class).optional().orElseThrow(()->new Problem(409,"ACCOUNT_CONFLICT"));
    }
}
