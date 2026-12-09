package dev.tracker;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

@Import(TestcontainersConfiguration.class)
@SpringBootTest(properties = {
        "tracker.api-token=test-token",
        "tracker.cors-origins=https://example.github.io",
        "tracker.cron-token=cron-secret",
        // The RFC 8291 example's key pair, standing in for real VAPID keys.
        "tracker.push.public-key=BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8",
        "tracker.push.private-key=yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw"})
@AutoConfigureMockMvc
class RemindersApiTests {

    private static final String AUTH = "Bearer test-token";

    @Autowired
    MockMvc mvc;

    private ResultActions putJson(String url, String json) throws Exception {
        return mvc.perform(put(url).header(HttpHeaders.AUTHORIZATION, AUTH)
                .contentType(MediaType.APPLICATION_JSON).content(json));
    }

    @Test
    void givesThePublicKeyAndKeepsReminderSettings() throws Exception {
        mvc.perform(get("/api/push/key").header(HttpHeaders.AUTHORIZATION, AUTH))
                .andExpect(jsonPath("$.publicKey").value(
                        "BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8"));

        putJson("/api/reminders", """
                {"timeZone":"Europe/Brussels","weighIn":"07:30","workout":"17:00","workoutDays":[5,1,3],"checkIn":null}""")
                .andExpect(status().isOk());
        mvc.perform(get("/api/reminders").header(HttpHeaders.AUTHORIZATION, AUTH))
                .andExpect(jsonPath("$.timeZone").value("Europe/Brussels"))
                .andExpect(jsonPath("$.weighIn").value("07:30"))
                .andExpect(jsonPath("$.workoutDays[0]").value(1))
                .andExpect(jsonPath("$.workoutDays[2]").value(5))
                .andExpect(jsonPath("$.checkIn").isEmpty());

        putJson("/api/reminders", """
                {"timeZone":"Mars/Olympus","weighIn":null,"workout":null,"workoutDays":[],"checkIn":null}""")
                .andExpect(status().isBadRequest());
        putJson("/api/reminders", """
                {"timeZone":"UTC","weighIn":"25:00","workout":null,"workoutDays":[],"checkIn":null}""")
                .andExpect(status().isBadRequest());
    }

    @Test
    void storesSubscriptionsButOnlyFromHttpsPushServices() throws Exception {
        putJson("/api/push/subscription", """
                {"endpoint":"https://push.example.com/abc","keys":{"p256dh":"BCVxsr7N","auth":"BTBZMq"},
                 "appUrl":"https://example.github.io/tracker/"}""")
                .andExpect(status().isNoContent());
        putJson("/api/push/subscription", """
                {"endpoint":"http://push.example.com/abc","keys":{"p256dh":"x","auth":"y"},
                 "appUrl":"https://example.github.io/tracker/"}""")
                .andExpect(status().isBadRequest());
    }

    @Test
    void theSchedulerNeedsItsToken() throws Exception {
        mvc.perform(post("/cron/reminders")).andExpect(status().isUnauthorized());
        mvc.perform(post("/cron/reminders").header("X-Cron-Token", "wrong")).andExpect(status().isUnauthorized());
        // A session token isn't the cron token either.
        mvc.perform(post("/cron/reminders").header("X-Cron-Token", "test-token")).andExpect(status().isUnauthorized());
        mvc.perform(post("/cron/reminders").header("X-Cron-Token", "cron-secret"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.due").isNumber());
    }
}
