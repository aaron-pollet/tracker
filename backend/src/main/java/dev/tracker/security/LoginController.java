package dev.tracker.security;

import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

/**
 * {@code POST /auth/login {"email", "password"}} returns {@code {"token"}}, a session token for the API.
 * The rules live in {@link LoginService}; this maps its result to HTTP.
 */
@RestController
public class LoginController {

    private final LoginService login;

    public LoginController(LoginService login) {
        this.login = login;
    }

    public record LoginRequest(String email, String password) {}

    public record LoginResponse(String token) {}

    @PostMapping("/auth/login")
    ResponseEntity<LoginResponse> login(@RequestBody(required = false) LoginRequest req) {
        LoginService.Result result = req == null ? login.signIn(null, null) : login.signIn(req.email(), req.password());
        return switch (result) {
            case LoginService.SignedIn(String token) ->
                    ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(new LoginResponse(token));
            case LoginService.Refused() -> ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
            case LoginService.Throttled(long seconds) -> ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                    .header(HttpHeaders.RETRY_AFTER, Long.toString(seconds))
                    .build();
            case LoginService.Unavailable() -> ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).build();
        };
    }
}
