package in.rekindgrid;

import java.io.IOException;
import java.util.UUID;
import jakarta.servlet.*;
import jakarta.servlet.http.*;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.servlet.HandlerMapping;

@Component
@Order(-110)
class RequestFilter extends OncePerRequestFilter {
    private final in.rekindgrid.identity.FirebaseLogin firebase;
    RequestFilter(in.rekindgrid.identity.FirebaseLogin firebase) { this.firebase=firebase; }
    @Override
    protected void doFilterInternal(HttpServletRequest req,HttpServletResponse res,FilterChain chain)
            throws IOException,ServletException {
        var id=UUID.randomUUID().toString();
        req.setAttribute("requestId",id);
        res.setHeader("X-Request-ID",id);
        res.setHeader("Content-Security-Policy","default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none';"+firebase.policy());
        res.setHeader("Referrer-Policy","same-origin");
        res.setHeader("Permissions-Policy","camera=(), microphone=(), geolocation=()");
        boolean api=req.getRequestURI().startsWith("/api/");
        res.setHeader("Cache-Control",req.getRequestURI().startsWith("/assets/")?
            "public,max-age=31536000,immutable":"private,no-store");
        long start=System.nanoTime();
        try {
            if (api && (req.getContentLengthLong()>32768 || req.getHeader("Transfer-Encoding")!=null)) {
                res.setStatus(413);
                res.setContentType("application/json");
                res.getWriter().write("{\"code\":\"BODY_TOO_LARGE\"}");
                return;
            }
            chain.doFilter(req,res);
        } finally {
            if (api) logger.info("requestId="+id+" route="+req.getAttribute(HandlerMapping.BEST_MATCHING_PATTERN_ATTRIBUTE)
                +" durationMs="+(System.nanoTime()-start)/1000000+" status="+res.getStatus());
        }
    }
}
