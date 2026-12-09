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
class MealsApiTests {


    @Autowired
    MockMvc mvc;

    private ResultActions putMeals(String json) throws Exception {
        return mvc.perform(put("/api/meals")
                .header(HttpHeaders.AUTHORIZATION, "Bearer test-token")
                .contentType(MediaType.APPLICATION_JSON)
                .content(json));
    }

    @Test
    void replacesTheWholeListOfMeals() throws Exception {
        putMeals("""
                {"meals":[
                  {"id":"m-breakfast","name":"Breakfast","foods":[
                    {"name":"Oats 60 g","kcal":228,"p":8,"c":39,"f":4},
                    {"name":"Whey","kcal":120,"p":24,"c":3,"f":1}]},
                  {"id":"m-shake","name":"Shake","foods":[{"name":"Whey","kcal":120,"p":24,"c":3,"f":1}]}]}""")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.meals.length()").value(2))
                .andExpect(jsonPath("$.meals[0].foods[1].p").value(24.0));

        // Saving the same ids again works (the old rows go first); leaving one out deletes it.
        putMeals("""
                {"meals":[{"id":"m-shake","name":"Shake","foods":[{"name":"Whey 2 scoops","kcal":240,"p":48,"c":6,"f":2}]}]}""")
                .andExpect(status().isOk());

        mvc.perform(get("/api/meals").header(HttpHeaders.AUTHORIZATION, "Bearer test-token"))
                .andExpect(jsonPath("$.meals.length()").value(1))
                .andExpect(jsonPath("$.meals[0].foods[0].name").value("Whey 2 scoops"));
    }

    @Test
    void rejectsEmptyMealsBadIdsAndMissingAuth() throws Exception {
        putMeals("{\"meals\":[{\"id\":\"m-x\",\"name\":\"X\",\"foods\":[]}]}").andExpect(status().isBadRequest());
        putMeals("{\"meals\":[{\"id\":\"not an id\",\"name\":\"X\",\"foods\":[{\"name\":\"a\",\"kcal\":1}]}]}")
                .andExpect(status().isBadRequest());
        putMeals("{}").andExpect(status().isBadRequest());
        mvc.perform(get("/api/meals")).andExpect(status().isUnauthorized());
    }
}
