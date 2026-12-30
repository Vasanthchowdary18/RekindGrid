package in.rekindgrid;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

@Controller
class BrowserRoutes {
    @GetMapping({"/","/devices","/devices/{id}","/planner","/planner/result","/cart","/login","/register",
        "/shops","/seller","/wishlist","/profile","/checkout","/orders","/orders/{id}","/orders/{id}/pay","/orders/{id}/receipt",
        "/staff/admin","/staff/orders","/staff/orders/{id}","/staff/report"})
    String index() { return "forward:/index.html"; }
}
