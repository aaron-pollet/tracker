package dev.tracker;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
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
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

@Import(TestcontainersConfiguration.class)
@SpringBootTest(properties = {
        "tracker.api-token=test-token",
        "tracker.cors-origins=https://example.github.io"})
@AutoConfigureMockMvc
class DayApiTests {

    private static final String AUTH = "Bearer test-token";

    @Autowired
    MockMvc mvc;

    private static MockHttpServletRequestBuilder authed(MockHttpServletRequestBuilder b) {
        return b.header(HttpHeaders.AUTHORIZATION, AUTH);
    }

    private static String day(String date, String foods, String workout) {
        return """
                {"date":"%s","weight":104.6,"tennis":true,"foods":[%s],"workout":%s}
                """.formatted(date, foods, workout);
    }

    @Test
    void putThenGetRoundTrips() throws Exception {
        String body = day("2026-12-07",
                """
                {"name":"Greek yoghurt","kcal":150,"p":25,"c":8,"f":2},
                {"name":"Chicken","kcal":330,"p":62,"c":0,"f":7}""",
                """
                {"split":"fullbody","type":"A","sets":{"squat":[{"kg":80,"reps":8},{"kg":null,"reps":null},{"kg":82.5,"reps":6}]}}""");
        mvc.perform(authed(put("/api/days/2026-12-07")).contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isOk());

        mvc.perform(authed(get("/api/days/2026-12-07")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.weight").value(104.6))
                .andExpect(jsonPath("$.tennis").value(true))
                .andExpect(jsonPath("$.foods.length()").value(2))
                .andExpect(jsonPath("$.foods[0].name").value("Greek yoghurt"))
                .andExpect(jsonPath("$.foods[1].p").value(62.0))
                .andExpect(jsonPath("$.workout.split").value("fullbody"))
                .andExpect(jsonPath("$.workout.type").value("A"))
                // the skipped middle set is preserved as an empty entry so set numbers stay aligned
                .andExpect(jsonPath("$.workout.sets.squat.length()").value(3))
                .andExpect(jsonPath("$.workout.sets.squat[1].kg").isEmpty())
                .andExpect(jsonPath("$.workout.sets.squat[2].kg").value(82.5));
    }

    @Test
    void storesMeasurementsAndKeepsThemWhenAnOlderAppLeavesThemOut() throws Exception {
        String with = """
                {"date":"2026-12-20","weight":100.0,"tennis":false,"foods":[],"workout":null,
                 "measurements":{"waist":98.5,"arm":38}}""";
        mvc.perform(authed(put("/api/days/2026-12-20")).contentType(MediaType.APPLICATION_JSON).content(with))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.measurements.waist").value(98.5))
                .andExpect(jsonPath("$.measurements.arm").value(38.0));

        // Re-sending a part updates it; leaving one out of the map removes it.
        String changed = with.replace("\"waist\":98.5,\"arm\":38", "\"waist\":97.0");
        mvc.perform(authed(put("/api/days/2026-12-20")).contentType(MediaType.APPLICATION_JSON).content(changed))
                .andExpect(jsonPath("$.measurements.waist").value(97.0))
                .andExpect(jsonPath("$.measurements.arm").doesNotExist());

        // An app that doesn't know about measurements doesn't wipe them.
        mvc.perform(authed(put("/api/days/2026-12-20")).contentType(MediaType.APPLICATION_JSON)
                        .content(day("2026-12-20", "", "null")))
                .andExpect(jsonPath("$.measurements.waist").value(97.0));
    }

    @Test
    void rejectsUnknownBodyPartsAndImplausibleSizes() throws Exception {
        for (String m : new String[] {"{\"tail\":20}", "{\"waist\":5}"}) {
            String body = """
                    {"date":"2026-12-21","weight":null,"tennis":false,"foods":[],"workout":null,"measurements":%s}
                    """.formatted(m);
            mvc.perform(authed(put("/api/days/2026-12-21")).contentType(MediaType.APPLICATION_JSON).content(body))
                    .andExpect(status().isBadRequest());
        }
    }

    @Test
    void keepsWarmUpSetsEvenBeforeTheyAreFilledIn() throws Exception {
        String body = day("2026-12-08", "",
                """
                {"split":"gzclp","type":"d1","sets":{"squat":[{"kg":40,"reps":8,"warmup":true},{"kg":null,"reps":null,"warmup":true},{"kg":100,"reps":3}]}}""");
        mvc.perform(authed(put("/api/days/2026-12-08")).contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isOk());

        mvc.perform(authed(get("/api/days/2026-12-08")))
                .andExpect(jsonPath("$.workout.sets.squat.length()").value(3))
                .andExpect(jsonPath("$.workout.sets.squat[0].warmup").value(true))
                .andExpect(jsonPath("$.workout.sets.squat[1].warmup").value(true))
                .andExpect(jsonPath("$.workout.sets.squat[1].kg").isEmpty())
                .andExpect(jsonPath("$.workout.sets.squat[2].warmup").value(false))
                .andExpect(jsonPath("$.workout.sets.squat[2].kg").value(100.0));
    }

    @Test
    void putReplacesFoodsAndWorkout() throws Exception {
        mvc.perform(authed(put("/api/days/2026-12-08")).contentType(MediaType.APPLICATION_JSON).content(day(
                        "2026-12-08", "{\"name\":\"A\",\"kcal\":1},{\"name\":\"B\",\"kcal\":2}",
                        "{\"split\":\"fullbody\",\"type\":\"B\",\"sets\":{\"row\":[{\"kg\":50,\"reps\":10}]}}")))
                .andExpect(status().isOk());
        mvc.perform(authed(put("/api/days/2026-12-08")).contentType(MediaType.APPLICATION_JSON).content(day(
                        "2026-12-08", "{\"name\":\"C\",\"kcal\":3}", "null")))
                .andExpect(status().isOk());

        mvc.perform(authed(get("/api/days/2026-12-08")))
                .andExpect(jsonPath("$.foods.length()").value(1))
                .andExpect(jsonPath("$.foods[0].name").value("C"))
                .andExpect(jsonPath("$.workout").isEmpty());
    }

    @Test
    void listFiltersByRange() throws Exception {
        for (String d : new String[] {"2027-01-01", "2027-01-02", "2027-01-05"}) {
            mvc.perform(authed(put("/api/days/" + d)).contentType(MediaType.APPLICATION_JSON).content(day(d, "", "null")))
                    .andExpect(status().isOk());
        }
        mvc.perform(authed(get("/api/days").param("from", "2027-01-01").param("to", "2027-01-03")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].date").value("2027-01-01"))
                .andExpect(jsonPath("$[1].date").value("2027-01-02"));
    }

    @Test
    void deleteRemovesDay() throws Exception {
        mvc.perform(authed(put("/api/days/2027-02-01")).contentType(MediaType.APPLICATION_JSON)
                .content(day("2027-02-01", "{\"name\":\"X\",\"kcal\":1}", "null"))).andExpect(status().isOk());
        mvc.perform(authed(delete("/api/days/2027-02-01"))).andExpect(status().isNoContent());
        mvc.perform(authed(get("/api/days/2027-02-01"))).andExpect(status().isNotFound());
    }

    @Test
    void rejectsMismatchedDateAndInvalidBody() throws Exception {
        mvc.perform(authed(put("/api/days/2026-12-09")).contentType(MediaType.APPLICATION_JSON)
                .content(day("2026-12-10", "", "null"))).andExpect(status().isBadRequest());
        // workout without a split
        mvc.perform(authed(put("/api/days/2026-12-09")).contentType(MediaType.APPLICATION_JSON)
                .content(day("2026-12-09", "", "{\"type\":\"upper\",\"sets\":{}}"))).andExpect(status().isBadRequest());
        // malformed ids
        mvc.perform(authed(put("/api/days/2026-12-09")).contentType(MediaType.APPLICATION_JSON)
                .content(day("2026-12-09", "", "{\"split\":\"apollonian\",\"type\":\"up per\",\"sets\":{}}")))
                .andExpect(status().isBadRequest());
        mvc.perform(authed(put("/api/days/2026-12-09")).contentType(MediaType.APPLICATION_JSON)
                .content(day("2026-12-09", "", "{\"split\":\"apollonian\",\"type\":\"upper\",\"sets\":{\"<b>\":[]}}")))
                .andExpect(status().isBadRequest());
    }

    @Test
    void storesApollonianWorkoutWithChosenAlternatives() throws Exception {
        String body = day("2026-12-11", "",
                """
                {"split":"apollonian","type":"upper","sets":{"dips":[{"kg":10,"reps":8}],"revrow":[{"kg":null,"reps":15}]}}""");
        mvc.perform(authed(put("/api/days/2026-12-11")).contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isOk());
        mvc.perform(authed(get("/api/days/2026-12-11")))
                .andExpect(jsonPath("$.workout.split").value("apollonian"))
                .andExpect(jsonPath("$.workout.type").value("upper"))
                .andExpect(jsonPath("$.workout.sets.dips[0].kg").value(10.0))
                .andExpect(jsonPath("$.workout.sets.revrow[0].reps").value(15));
    }

    @Test
    void activeSplitSettingRoundTrips() throws Exception {
        mvc.perform(authed(put("/api/settings")).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"activeSplit\":\"apollonian\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.activeSplit").value("apollonian"));
        mvc.perform(authed(get("/api/settings"))).andExpect(jsonPath("$.activeSplit").value("apollonian"));
        // null leaves it unchanged; malformed ids are rejected
        mvc.perform(authed(put("/api/settings")).contentType(MediaType.APPLICATION_JSON).content("{\"activeSplit\":null}"))
                .andExpect(jsonPath("$.activeSplit").value("apollonian"));
        mvc.perform(authed(put("/api/settings")).contentType(MediaType.APPLICATION_JSON)
                .content("{\"activeSplit\":\"drop table\"}")).andExpect(status().isBadRequest());
        mvc.perform(get("/api/settings")).andExpect(status().isUnauthorized());
    }

    @Test
    void requiresValidToken() throws Exception {
        mvc.perform(get("/api/days")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/days").header(HttpHeaders.AUTHORIZATION, "Bearer wrong"))
                .andExpect(status().isUnauthorized());
        mvc.perform(authed(get("/api/days"))).andExpect(status().isOk());
    }

    @Test
    void corsPreflightAndUnauthorizedResponsesCarryCorsHeaders() throws Exception {
        mvc.perform(options("/api/days/2026-12-07")
                        .header(HttpHeaders.ORIGIN, "https://example.github.io")
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "PUT")
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_HEADERS, "authorization,content-type"))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, "https://example.github.io"));

        mvc.perform(get("/api/days").header(HttpHeaders.ORIGIN, "https://example.github.io"))
                .andExpect(status().isUnauthorized())
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, "https://example.github.io"));

        mvc.perform(options("/api/days").header(HttpHeaders.ORIGIN, "https://evil.example")
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "GET"))
                .andExpect(status().isForbidden());
    }

    @Test
    void keepsTheWorkoutTimer() throws Exception {
        String body = day("2026-12-09", "",
                """
                {"split":"warrior-1","type":"C","sets":{"bbohp":[{"kg":50,"reps":7}]},
                 "startedAt":"2026-12-09T17:02:00Z","finishedAt":"2026-12-09T17:58:30Z"}""");
        mvc.perform(authed(put("/api/days/2026-12-09")).contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isOk());
        mvc.perform(authed(get("/api/days/2026-12-09")))
                .andExpect(jsonPath("$.workout.startedAt").value("2026-12-09T17:02:00Z"))
                .andExpect(jsonPath("$.workout.finishedAt").value("2026-12-09T17:58:30Z"));

        // A finish before the start is dropped; a workout without a timer has neither.
        String backwards = day("2026-12-10", "",
                """
                {"split":"warrior-1","type":"A","sets":{},"startedAt":"2026-12-10T18:00:00Z","finishedAt":"2026-12-10T17:00:00Z"}""");
        mvc.perform(authed(put("/api/days/2026-12-10")).contentType(MediaType.APPLICATION_JSON).content(backwards))
                .andExpect(jsonPath("$.workout.startedAt").value("2026-12-10T18:00:00Z"))
                .andExpect(jsonPath("$.workout.finishedAt").doesNotExist());
        mvc.perform(authed(put("/api/days/2026-12-11")).contentType(MediaType.APPLICATION_JSON)
                        .content(day("2026-12-11", "", "{\"split\":\"gzclp\",\"type\":\"d1\",\"sets\":{}}")))
                .andExpect(jsonPath("$.workout.startedAt").doesNotExist());
    }

    @Test
    void keepsWhetherASetIsTickedOff() throws Exception {
        String body = day("2027-03-01", "",
                """
                {"split":"fullbody","type":"A","sets":{"squat":[{"kg":80,"reps":8},{"kg":82.5,"reps":6,"pending":true}]}}""");
        mvc.perform(authed(put("/api/days/2027-03-01")).contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isOk());
        mvc.perform(authed(get("/api/days/2027-03-01")))
                .andExpect(jsonPath("$.workout.sets.squat[0].pending").value(false))
                .andExpect(jsonPath("$.workout.sets.squat[1].pending").value(true))
                .andExpect(jsonPath("$.workout.sets.squat[1].kg").value(82.5));
    }

    @Test
    void healthIsPublic() throws Exception {
        mvc.perform(get("/actuator/health")).andExpect(status().isOk());
    }
}
