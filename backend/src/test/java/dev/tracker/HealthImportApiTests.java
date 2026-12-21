package dev.tracker;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import java.time.LocalDate;
import java.time.ZoneOffset;
import org.junit.jupiter.api.BeforeEach;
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
        "tracker.cors-origins=https://example.github.io"})
@AutoConfigureMockMvc
class HealthImportApiTests {

    private static final String AUTH = "Bearer test-token";

    @Autowired
    MockMvc mvc;

    private String key;

    @BeforeEach
    void newKey() throws Exception {
        String body = mvc.perform(post("/api/health/key").header(HttpHeaders.AUTHORIZATION, AUTH))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        key = JsonPath.read(body, "$.key");
    }

    private ResultActions send(String key, String json) throws Exception {
        var req = post("/import/health").contentType(MediaType.APPLICATION_JSON).content(json);
        if (key != null) req.header("X-Import-Key", key);
        return mvc.perform(req);
    }

    private ResultActions putDay(String date, String json) throws Exception {
        return mvc.perform(put("/api/days/" + date).header(HttpHeaders.AUTHORIZATION, AUTH)
                .contentType(MediaType.APPLICATION_JSON).content(json));
    }

    private ResultActions getDay(String date) throws Exception {
        return mvc.perform(get("/api/days/" + date).header(HttpHeaders.AUTHORIZATION, AUTH));
    }

    /** Days that store something are ~300 days back: the database is shared, and other tests use recent fixed dates. */
    private static String today(int plusDays) {
        return LocalDate.now(ZoneOffset.UTC).plusDays(plusDays).toString();
    }

@Test
void importsTheDaysTotalsAsOneEntryNextToFoodLoggedInTheApp() throws Exception {
        String date = today(-300);
        putDay(date, """
                {"date":"%s","weight":null,"tennis":false,"foods":[{"name":"Apple","kcal":80,"p":0,"c":20,"f":0}],"workout":null}"""
                .formatted(date)).andExpect(status().isOk());

        send(key, """
                {"date":"%s","source":"Cronometer","kcal":"1 850 kcal","protein":"162,4 g","carbs":150,"fat":"60 g","weight":"104,6 kg"}"""
                .formatted(date))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.kcal").value(1850))
                .andExpect(jsonPath("$.weight").value(104.6));

        getDay(date)
                .andExpect(jsonPath("$.foods.length()").value(2))
                .andExpect(jsonPath("$.foods[0].name").value("Cronometer"))
                .andExpect(jsonPath("$.foods[0].imported").value(true))
                .andExpect(jsonPath("$.foods[0].p").value(162.4))
                .andExpect(jsonPath("$.foods[1].name").value("Apple"))
                .andExpect(jsonPath("$.foods[1].imported").value(false))
                .andExpect(jsonPath("$.weight").value(104.6))
                .andExpect(jsonPath("$.weightImported").value(true));

        // A later sync replaces the import instead of adding a second one.
        send(key, """
                {"date":"%s","source":"Cronometer","kcal":2010,"protein":170,"carbs":160,"fat":70}""".formatted(date))
                .andExpect(status().isOk());
        getDay(date)
                .andExpect(jsonPath("$.foods.length()").value(2))
                .andExpect(jsonPath("$.foods[0].kcal").value(2010.0));

        mvc.perform(get("/api/health").header(HttpHeaders.AUTHORIZATION, AUTH))
                .andExpect(jsonPath("$.hasKey").value(true))
                .andExpect(jsonPath("$.lastImportDate").value(date));
}

    @Test
    void theAppsSavesKeepTheImportEvenWhenTheAppHadNotSeenItYet() throws Exception {
        String date = today(-301);
        send(key, """
                {"date":"%s","kcal":1900,"protein":150,"carbs":180,"fat":65,"weight":103.2}""".formatted(date))
                .andExpect(status().isOk());

        // An older copy of the day, without the import, logs tennis.
        putDay(date, """
                {"date":"%s","weight":null,"tennis":true,"foods":[],"workout":null}""".formatted(date))
                .andExpect(status().isOk());
        getDay(date)
                .andExpect(jsonPath("$.tennis").value(true))
                .andExpect(jsonPath("$.foods.length()").value(1))
                .andExpect(jsonPath("$.foods[0].name").value("Apple Health"))
                .andExpect(jsonPath("$.weight").value(103.2))
                .andExpect(jsonPath("$.weightImported").value(true));

        // Sending the import back changes nothing, and it isn't duplicated.
        putDay(date, """
                {"date":"%s","weight":103.2,"tennis":true,"foods":[{"name":"Apple Health","kcal":1900,"imported":true}],"workout":null}"""
                .formatted(date)).andExpect(status().isOk());
        getDay(date)
                .andExpect(jsonPath("$.foods.length()").value(1))
                .andExpect(jsonPath("$.weightImported").value(true));
    }

    @Test
    void aWeightTypedInTheAppWinsOverTheImportedOne() throws Exception {
        String date = today(-302);
        putDay(date, """
                {"date":"%s","weight":101.0,"tennis":false,"foods":[],"workout":null}""".formatted(date))
                .andExpect(status().isOk());
        send(key, """
                {"date":"%s","weight":"99.9"}""".formatted(date)).andExpect(status().isOk());
        getDay(date)
                .andExpect(jsonPath("$.weight").value(101.0))
                .andExpect(jsonPath("$.weightImported").value(false));
    }

    @Test
    void storesNoMacrosItWasNotSent() throws Exception {
        String date = today(-304);
        send(key, """
                {"date":"%s","kcal":1900,"protein":"150 g","carbs":"","weight":102.5}""".formatted(date))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("kcal came without carbs, fat: nothing was imported"));
        getDay(date).andExpect(status().isNotFound());

        // 0 g is a number that was sent, so it is stored as such.
        send(key, """
                {"date":"%s","kcal":1900,"protein":150,"carbs":0,"fat":"0 g"}""".formatted(date))
                .andExpect(status().isOk());
        getDay(date).andExpect(jsonPath("$.foods[0].c").value(0.0));
    }

    @Test
    void nothingToImportStoresNoDay() throws Exception {
        String date = today(-303);
        send(key, """
                {"date":"%s","kcal":0,"protein":"","weight":""}""".formatted(date)).andExpect(status().isOk());
        getDay(date).andExpect(status().isNotFound());
    }

    @Test
    void refusesAWrongOrRevokedKey() throws Exception {
        String body = """
                {"date":"%s","kcal":1800,"protein":150,"carbs":170,"fat":60}""".formatted(today(-305));
        send(null, body).andExpect(status().isUnauthorized());
        send("not-the-key", body).andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error").isNotEmpty());

        String old = key;
        newKey();
        send(old, body).andExpect(status().isUnauthorized());
        send(key, body).andExpect(status().isOk());

        mvc.perform(delete("/api/health/key").header(HttpHeaders.AUTHORIZATION, AUTH))
                .andExpect(status().isNoContent());
        send(key, body).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/health").header(HttpHeaders.AUTHORIZATION, AUTH))
                .andExpect(jsonPath("$.hasKey").value(false));
    }

    @Test
    void theKeyCanOnlyImport() throws Exception {
        mvc.perform(get("/api/days").header(HttpHeaders.AUTHORIZATION, "Bearer " + key))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void refusesImplausibleNumbersAndDates() throws Exception {
        send(key, """
                {"date":"%s","weight":"230 lb kg","kcal":"lots"}""".formatted(today(0)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("kcal is not a number: lots"));
        send(key, """
                {"date":"%s","weight":"23"}""".formatted(today(0)))
                .andExpect(status().isBadRequest());
        send(key, """
                {"date":"%s","kcal":1800,"protein":150,"carbs":170,"fat":60}""".formatted(today(5)))
                .andExpect(status().isBadRequest());
        send(key, """
                {"kcal":1800}""").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").isNotEmpty());
    }

    @Test
    void keepsTheCalorieTargetMode() throws Exception {
        mvc.perform(put("/api/settings").header(HttpHeaders.AUTHORIZATION, AUTH)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"kcalMode\":\"adaptive\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.kcalMode").value("adaptive"));
        mvc.perform(put("/api/settings").header(HttpHeaders.AUTHORIZATION, AUTH)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"kcalMode\":\"guess\"}"))
                .andExpect(status().isBadRequest());
    }
}
