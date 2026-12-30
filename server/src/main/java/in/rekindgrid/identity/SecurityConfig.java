package in.rekindgrid.identity;

import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.context.annotation.*;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.core.userdetails.User;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.*;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.ProviderManager;

@Configuration
class SecurityConfig {
    @Bean
    PasswordEncoder encoder() {
        return new DelegatingPasswordEncoder("bcrypt", java.util.Map.of("bcrypt", new BCryptPasswordEncoder(12)));
    }

    @Bean
    AuthenticationManager authenticationManager(JdbcClient db, PasswordEncoder encoder) {
        UserDetailsService users = email -> db.sql("SELECT email,password_hash,role FROM account WHERE email=? AND password_hash IS NOT NULL")
            .param(email).query((rs,n) -> User.withUsername(rs.getString("email"))
                .password(rs.getString("password_hash")).roles(rs.getString("role")).build())
            .optional().orElseThrow(() -> new UsernameNotFoundException("Invalid credentials"));
        var provider = new DaoAuthenticationProvider(users);
        provider.setPasswordEncoder(encoder);
        return new ProviderManager(provider);
    }

    @Bean
    HttpSessionSecurityContextRepository sessions() {
        return new HttpSessionSecurityContextRepository();
    }

    private static void error(HttpServletResponse response, int status, String code) throws IOException {
        response.setStatus(status);
        response.setContentType("application/json");
        response.getWriter().write("{\"code\":\"" + code + "\"}");
    }

    @Bean
    SecurityFilterChain security(HttpSecurity http, HttpSessionSecurityContextRepository sessions) throws Exception {
        return http.securityContext(c -> c.securityContextRepository(sessions))
            .requestCache(c -> c.disable())
            .authorizeHttpRequests(access -> access
                .dispatcherTypeMatchers(jakarta.servlet.DispatcherType.FORWARD,jakarta.servlet.DispatcherType.ERROR).permitAll()
                .requestMatchers(HttpMethod.GET,"/","/index.html","/assets/**","/devices","/devices/*",
                    "/planner","/planner/result","/cart","/login","/register","/shops","/seller","/wishlist","/profile","/checkout","/orders","/orders/**").permitAll()
                .requestMatchers("/staff/**").hasRole("STAFF")
                .requestMatchers(HttpMethod.GET,"/actuator/health").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/v1/session", "/api/v1/devices", "/api/v1/devices/*", "/api/v1/shops", "/api/v1/reviews/*").permitAll()
                .requestMatchers(HttpMethod.POST, "/api/v1/accounts", "/api/v1/session", "/api/v1/session/google", "/api/v1/plans").permitAll()
                .requestMatchers(HttpMethod.DELETE, "/api/v1/session").authenticated()
                .requestMatchers("/api/v1/staff/**").hasRole("STAFF")
                .requestMatchers("/api/v1/orders/**", "/api/v1/cart", "/api/v1/profile", "/api/v1/profile/**").hasRole("BUYER")
                .requestMatchers("/error").permitAll()
                .requestMatchers(HttpMethod.GET,"/api/**").permitAll()
                .anyRequest().denyAll())
            .exceptionHandling(e -> e
                .authenticationEntryPoint((req,res,ex) -> error(res,401,"SIGN_IN_REQUIRED"))
                .accessDeniedHandler((req,res,ex) -> error(res,403,"FORBIDDEN")))
            .logout(c -> c.disable())
            .build();
    }
}
