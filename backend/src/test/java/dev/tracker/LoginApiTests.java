package dev.tracker;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

@Import(TestcontainersConfiguration.class)
@SpringBootTest(properties = {
        "tracker.api-token=",
        "tracker.session-secret=0123456789abcdef0123456789abcdef",
        "tracker.login.email=me@example.com",
        // bcrypt (cost 4) of "correct horse battery"
        "tracker.login.password-hash=$2y$04$NJnhZFAQw1kSlKN1ei.60OKe1lEUo4ajAr3URrnYyrjNRRv6UFIfG",
        "tracker.cors-origins=https://example.github.io"})
@AutoConfigureMockMvc
class LoginApiTests {

    @Autowired
    MockMvc mvc;

    @Test
    void signInThenUseTheApi() throws Exception {
        String body = mvc.perform(post("/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"me@example.com\",\"password\":\"correct horse battery\"}"))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.CACHE_CONTROL, "no-store"))
                .andExpect(jsonPath("$.token").isString())
                .andReturn().getResponse().getContentAsString();
        String token = JsonPath.read(body, "$.token");

        mvc.perform(get("/api/days").header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk());
    }

    @Test
    void wrongPasswordGetsNoToken() throws Exception {
        mvc.perform(post("/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"me@example.com\",\"password\":\"nope\"}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void apiRejectsMissingOrForgedSessions() throws Exception {
        mvc.perform(get("/api/days")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/days").header(HttpHeaders.AUTHORIZATION, "Bearer v1.bWVAZXhhbXBsZS5jb206OTk5OTk5OTk5OQ.AAAA"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void theAppCanCallSignInFromItsOrigin() throws Exception {
        mvc.perform(options("/auth/login")
                        .header(HttpHeaders.ORIGIN, "https://example.github.io")
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "POST")
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_HEADERS, "Content-Type"))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, "https://example.github.io"));
    }
}
