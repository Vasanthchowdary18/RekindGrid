package in.rekindgrid.identity;

import in.rekindgrid.Destination;
import in.rekindgrid.Problem;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.security.Principal;
import java.util.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/profile")
class ProfileController {
    private final Actors actors;
    private final JdbcClient db;

    ProfileController(Actors actors, JdbcClient db) {
        this.actors=actors;
        this.db=db;
    }

    record Profile(String displayName, long version, boolean googleLinked, boolean passwordEnabled,
                   List<String> addresses) {}
    record Update(@NotNull @Size(max=60) String displayName, @NotNull @PositiveOrZero Long version,
                  @NotNull @Size(max=5) List<@NotNull @Pattern(regexp=Destination.SAVED) String> addresses) {}

    @GetMapping
    @Transactional(readOnly=true, isolation=org.springframework.transaction.annotation.Isolation.REPEATABLE_READ)
    Profile get(Principal user) {
        return load(actors.require(user,"BUYER"));
    }

    private Profile load(UUID id) {
        var codes=db.sql("SELECT code FROM buyer_address WHERE buyer_id=? ORDER BY position")
            .param(id).query(String.class).list();
        return db.sql("SELECT display_name,profile_version,firebase_id IS NOT NULL,password_hash IS NOT NULL FROM account WHERE id=?")
            .param(id).query((row,n)->new Profile(row.getString(1),row.getLong(2),
                row.getBoolean(3),row.getBoolean(4),codes)).single();
    }

    @PutMapping
    @Transactional
    Profile save(Principal user, @Valid @RequestBody Update input) {
        UUID id=actors.require(user,"BUYER");
        var codes=input.addresses();
        if (new HashSet<>(codes).size()!=codes.size() || input.displayName().chars().anyMatch(Character::isISOControl))
            throw new Problem(422,"INVALID_PROFILE");
        int changed=db.sql("""
            UPDATE account SET display_name=?,profile_version=profile_version+1
            WHERE id=? AND profile_version=?
            """).params(input.displayName().strip(),id,input.version()).update();
        if (changed!=1) throw new Problem(409,"PROFILE_CHANGED");
        db.sql("DELETE FROM buyer_address WHERE buyer_id=?").param(id).update();
        for (int i=0;i<codes.size();i++)
            db.sql("INSERT INTO buyer_address(buyer_id,position,code) VALUES (?,?,?)")
                .params(id,i,codes.get(i)).update();
        return load(id);
    }
}
