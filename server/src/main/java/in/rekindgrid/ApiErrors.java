package in.rekindgrid;

import org.springframework.dao.DataAccessException;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestControllerAdvice
class ApiErrors {
    record Error(String code) {}

    @ExceptionHandler(Problem.class)
    ResponseEntity<?> conflict(Problem ex, jakarta.servlet.http.HttpServletRequest request) {
        return ResponseEntity.status(ex.status).body(java.util.Map.of("code",ex.getMessage(),
            "deviceIds",ex.ids,"requestId",String.valueOf(request.getAttribute("requestId"))));
    }

    @ExceptionHandler({org.springframework.web.bind.MissingRequestHeaderException.class,
        org.springframework.web.method.annotation.MethodArgumentTypeMismatchException.class})
    ResponseEntity<Error> malformedParameter() {
        return malformed();
    }

    @ExceptionHandler(org.springframework.web.servlet.resource.NoResourceFoundException.class)
    ResponseEntity<Error> missing() {
        return ResponseEntity.status(404).body(new Error("NOT_FOUND"));
    }

    @ExceptionHandler(ResponseStatusException.class)
    ResponseEntity<Error> status(ResponseStatusException ex) {
        return ResponseEntity.status(ex.getStatusCode()).body(new Error(switch(ex.getStatusCode().value()) {
            case 401 -> "INVALID_CREDENTIALS";
            case 404 -> "NOT_FOUND";
            case 409 -> "ACCOUNT_CONFLICT";
            case 422 -> "INVALID_INPUT";
            case 429 -> "COOLDOWN";
            default -> "UNAVAILABLE";
        }));
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    ResponseEntity<Error> malformed() {
        return ResponseEntity.badRequest().body(new Error("BAD_REQUEST"));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    ResponseEntity<Error> invalid() {
        return ResponseEntity.status(422).body(new Error("INVALID_INPUT"));
    }

    @ExceptionHandler(DataAccessException.class)
    ResponseEntity<Error> unavailable() {
        return ResponseEntity.status(503).body(new Error("UNAVAILABLE"));
    }
}
