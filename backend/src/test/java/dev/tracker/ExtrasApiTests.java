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
class ExtrasApiTests {

    @Autowired
    MockMvc mvc;

    private ResultActions putExtras(String json) throws Exception {
        return mvc.perform(put("/api/extras")
                .header(HttpHeaders.AUTHORIZATION, "Bearer test-token")
                .contentType(MediaType.APPLICATION_JSON)
                .content(json));
    }

    @Test
    void keepsExtrasPerWorkoutInOrderAndReplacesThem() throws Exception {
        putExtras("""
                {"extras":{"warrior-1/C":[
                  {"id":"facepull","name":"Face pulls","sets":3,"reps":"12–15"},
                  {"id":"c-landmine-row","name":"Landmine row","sets":2,"reps":"8–10"},
                  {"id":"facepull","name":"Face pulls","sets":3,"reps":"12–15"}],
                 "gzclp/d1":[{"id":"calfraise","name":"Standing calf raises","sets":4,"reps":"15"}]}}""")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.extras['warrior-1/C'].length()").value(2))
                .andExpect(jsonPath("$.extras['warrior-1/C'][1].name").value("Landmine row"));

        // Re-sending a list that keeps some of the same exercises, in a new order, must not clash.
        putExtras("""
                {"extras":{"warrior-1/C":[
                  {"id":"c-landmine-row","name":"Landmine row","sets":3,"reps":"8–10"},
                  {"id":"facepull","name":"Face pulls","sets":3,"reps":"12–15"}]}}""")
                .andExpect(status().isOk());

        mvc.perform(get("/api/extras").header(HttpHeaders.AUTHORIZATION, "Bearer test-token"))
                .andExpect(jsonPath("$.extras.length()").value(1))
                .andExpect(jsonPath("$.extras['warrior-1/C'][0].id").value("c-landmine-row"))
                .andExpect(jsonPath("$.extras['warrior-1/C'][0].sets").value(3));
    }

    @Test
    void rejectsBadInputAndMissingAuth() throws Exception {
        putExtras("{\"extras\":{\"no-slash\":[]}}").andExpect(status().isBadRequest());
        putExtras("{\"extras\":{\"a/b\":[{\"id\":\"x y\",\"name\":\"X\",\"sets\":3,\"reps\":\"8\"}]}}")
                .andExpect(status().isBadRequest());
        putExtras("{\"extras\":{\"a/b\":[{\"id\":\"x\",\"name\":\"X\",\"sets\":0,\"reps\":\"8\"}]}}")
                .andExpect(status().isBadRequest());
        mvc.perform(get("/api/extras")).andExpect(status().isUnauthorized());
    }
}
