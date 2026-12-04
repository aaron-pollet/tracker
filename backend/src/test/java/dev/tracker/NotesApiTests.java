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
class NotesApiTests {

    @Autowired
    MockMvc mvc;

    private ResultActions putNotes(String json) throws Exception {
        return mvc.perform(put("/api/notes")
                .header(HttpHeaders.AUTHORIZATION, "Bearer test-token")
                .contentType(MediaType.APPLICATION_JSON)
                .content(json));
    }

    @Test
    void replacesTheWholeSetOfNotes() throws Exception {
        putNotes("""
                {"notes":{"warrior-1/C/wchinup":"No dip belt: lat pulldown instead","gzclp/d1/squat":"Safety bars"}}""")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.notes['warrior-1/C/wchinup']").value("No dip belt: lat pulldown instead"));

        // Leaving one out deletes it; a blank one is dropped; changed text is updated.
        putNotes("""
                {"notes":{"gzclp/d1/squat":"Safety bars at 5","basic-beginner/B/chinup":"  "}}""")
                .andExpect(status().isOk());

        mvc.perform(get("/api/notes").header(HttpHeaders.AUTHORIZATION, "Bearer test-token"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.notes.length()").value(1))
                .andExpect(jsonPath("$.notes['gzclp/d1/squat']").value("Safety bars at 5"));

        putNotes("{\"notes\":{}}").andExpect(jsonPath("$.notes.length()").value(0));
    }

    @Test
    void rejectsBadKeysOverlongNotesAndMissingAuth() throws Exception {
        putNotes("{\"notes\":{\"not a key\":\"x\"}}").andExpect(status().isBadRequest());
        putNotes("{\"notes\":{\"a/b/c\":\"" + "x".repeat(301) + "\"}}").andExpect(status().isBadRequest());
        putNotes("{}").andExpect(status().isBadRequest());
        mvc.perform(get("/api/notes")).andExpect(status().isUnauthorized());
    }
}
