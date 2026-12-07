package dev.tracker;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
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
        "tracker.cors-origins=https://example.github.io"})
@AutoConfigureMockMvc
class CustomWorkoutsApiTests {

    @Autowired
    MockMvc mvc;

    private ResultActions putWorkouts(String json) throws Exception {
        return putTo("/api/custom-workouts", json);
    }

    private ResultActions putTo(String path, String json) throws Exception {
        return mvc.perform(put(path)
                .header(HttpHeaders.AUTHORIZATION, "Bearer test-token")
                .contentType(MediaType.APPLICATION_JSON)
                .content(json));
    }

    @Test
    void keepsWorkoutsInOrderAndReplacesThem() throws Exception {
        putWorkouts("""
                {"workouts":[
                  {"id":"w-push","name":" Push day ","archived":false},
                  {"id":"w-legs","name":"Legs"},
                  {"id":"w-push","name":"Duplicate"}]}""")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.workouts.length()").value(2))
                .andExpect(jsonPath("$.workouts[0].name").value("Push day"))
                .andExpect(jsonPath("$.workouts[1].archived").value(false));

        putWorkouts("""
                {"workouts":[{"id":"w-legs","name":"Legs","archived":true}]}""")
                .andExpect(status().isOk());
        mvc.perform(get("/api/custom-workouts").header(HttpHeaders.AUTHORIZATION, "Bearer test-token"))
                .andExpect(jsonPath("$.workouts.length()").value(1))
                .andExpect(jsonPath("$.workouts[0].id").value("w-legs"))
                .andExpect(jsonPath("$.workouts[0].archived").value(true));
    }

    @Test
    void keepsSplitDaysApartFromFreeWorkouts() throws Exception {
        putWorkouts("{\"workouts\":[{\"id\":\"w-free\",\"name\":\"Free\"}]}").andExpect(status().isOk());
        putTo("/api/split-days", """
                {"workouts":[{"id":"d-upper","name":"Upper"},{"id":"d-lower","name":"Lower"}]}""")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.workouts.length()").value(2));

        // Saving one list leaves the other alone, both ways.
        putWorkouts("{\"workouts\":[{\"id\":\"w-free\",\"name\":\"Free 2\"}]}").andExpect(status().isOk());
        mvc.perform(get("/api/split-days").header(HttpHeaders.AUTHORIZATION, "Bearer test-token"))
                .andExpect(jsonPath("$.workouts.length()").value(2))
                .andExpect(jsonPath("$.workouts[1].name").value("Lower"));
        putTo("/api/split-days", "{\"workouts\":[]}").andExpect(status().isOk());
        mvc.perform(get("/api/custom-workouts").header(HttpHeaders.AUTHORIZATION, "Bearer test-token"))
                .andExpect(jsonPath("$.workouts.length()").value(1))
                .andExpect(jsonPath("$.workouts[0].name").value("Free 2"));
    }

    @Test
    void rejectsBadIdsAndNames() throws Exception {
        putWorkouts("{\"workouts\":[{\"id\":\"no spaces\",\"name\":\"X\"}]}").andExpect(status().isBadRequest());
        putWorkouts("{\"workouts\":[{\"id\":\"w-x\",\"name\":\"  \"}]}").andExpect(status().isBadRequest());
        putWorkouts("{\"workouts\":[{\"id\":\"w-x\",\"name\":\"" + "x".repeat(41) + "\"}]}")
                .andExpect(status().isBadRequest());
    }

    @Test
    void needsTheToken() throws Exception {
        mvc.perform(get("/api/custom-workouts")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/split-days")).andExpect(status().isUnauthorized());
    }
}
