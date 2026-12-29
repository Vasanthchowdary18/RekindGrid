package in.rekindgrid.identity;

import jakarta.servlet.http.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.authentication.*;
import org.springframework.security.core.*;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1")
class SessionController {
    record Actor(UUID id, String email, String role) {}
    record Session(Actor actor, String csrfToken, FirebaseLogin.Config firebase) {}
    record GoogleToken(@NotBlank @Size(max=16000) String idToken) {}
    private final FirebaseLogin firebase;
    record Credentials(@NotBlank @Email @Size(max=254) String email,
                       @NotBlank @Size(min=12,max=64) String password) {
        Credentials {
            if (email != null) email = email.strip().toLowerCase(Locale.ROOT);
        }
        void checkLength() {
            if (password.getBytes(java.nio.charset.StandardCharsets.UTF_8).length > 72)
                throw new ResponseStatusException(HttpStatus.valueOf(422));
        }
    }

    private final JdbcClient db;
    private final PasswordEncoder encoder;
    private final AuthenticationManager manager;
    private final HttpSessionSecurityContextRepository sessions;
    private final Map<String,Window> attempts = new HashMap<>();
    private record Window(int count, long until) {}

    SessionController(JdbcClient db, PasswordEncoder encoder, AuthenticationManager manager,
                      HttpSessionSecurityContextRepository sessions, FirebaseLogin firebase) {
        this.firebase=firebase;
        this.db = db;
        this.encoder = encoder;
        this.manager = manager;
        this.sessions = sessions;
    }

    @GetMapping("/session")
    Session session(Authentication auth, CsrfToken token) {
        Actor actor = auth == null ? null : db.sql("SELECT id,email,role FROM account WHERE email=?")
            .param(auth.getName()).query(Actor.class).optional().orElse(null);
        return new Session(actor, token.getToken(),firebase.config());
    }

    @PostMapping("/accounts")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    void register(@Valid @RequestBody Credentials input) {
        input.checkLength();
        int count = db.sql("INSERT INTO account(id,email,password_hash) VALUES (?,?,?) ON CONFLICT(email) DO NOTHING")
            .params(UUID.randomUUID(), input.email(), encoder.encode(input.password())).update();
        if (count == 0) throw new ResponseStatusException(HttpStatus.CONFLICT);
    }

    // A single local server shares these one-minute windows across all sessions.
    private synchronized void throttle(String email, String ip) {
        long now = System.currentTimeMillis();
        attempts.values().removeIf(w -> w.until() <= now);
        for (String key : List.of("ip:" + ip, "email:" + email)) {
            Window window = attempts.getOrDefault(key, new Window(0, now + 60000));
            if (window.count() >= (key.startsWith("ip:") ? 25 : 5))
                throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS);
            attempts.put(key, new Window(window.count()+1, window.until()));
        }
    }

    @PostMapping("/session")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void login(@Valid @RequestBody Credentials input, HttpServletRequest request, HttpServletResponse response) {
        input.checkLength();
        throttle(input.email(),request.getRemoteAddr());
        Authentication auth;
        try {
            auth = manager.authenticate(UsernamePasswordAuthenticationToken.unauthenticated(input.email(),input.password()));
        } catch (AuthenticationServiceException ex) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE);
        } catch (AuthenticationException ex) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        }
        synchronized (this) { attempts.remove("email:" + input.email()); }
        establish(auth,request,response);
    }

    record LinkGoogle(@NotBlank @Size(max=16000) String idToken,
                      @NotBlank @Size(min=12,max=64) String password) {}

    @PostMapping("/profile/google")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void linkGoogle(Authentication auth, @Valid @RequestBody LinkGoogle input, HttpServletRequest request) {
        String email=auth.getName();
        new Credentials(email,input.password()).checkLength();
        throttle(email,request.getRemoteAddr());
        try {
            manager.authenticate(UsernamePasswordAuthenticationToken.unauthenticated(email,input.password()));
        } catch (AuthenticationException ex) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        }
        firebase.link(input.idToken(),email);
        synchronized (this) { attempts.remove("email:"+email); }
    }

    @PostMapping("/session/google")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void google(@Valid @RequestBody GoogleToken input, HttpServletRequest request, HttpServletResponse response) {
        String ip=request.getRemoteAddr();
        throttle("google:"+ip,ip);
        String email=firebase.authenticate(input.idToken());
        synchronized (this) { attempts.remove("email:google:"+ip); }
        establish(UsernamePasswordAuthenticationToken.authenticated(email,null,
            org.springframework.security.core.authority.AuthorityUtils.createAuthorityList("ROLE_BUYER")),request,response);
    }

    private void establish(Authentication auth,HttpServletRequest request,HttpServletResponse response) {
        invalidate(request);
        var context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(auth);
        SecurityContextHolder.setContext(context);
        sessions.saveContext(context,request,response);
    }

    @DeleteMapping("/session")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void logout(HttpServletRequest request) {
        invalidate(request);
    }

    private void invalidate(HttpServletRequest request) {
        SecurityContextHolder.clearContext();
        HttpSession old = request.getSession(false);
        if (old != null) old.invalidate();
    }
}
