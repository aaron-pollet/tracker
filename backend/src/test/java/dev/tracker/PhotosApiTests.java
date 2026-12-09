package dev.tracker;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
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
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MockMvc;

@Import(TestcontainersConfiguration.class)
@SpringBootTest(properties = {
        "tracker.api-token=test-token",
        "tracker.cors-origins=https://example.github.io"})
@AutoConfigureMockMvc
class PhotosApiTests {

    private static final String AUTH = "Bearer test-token";
    private static final byte[] JPEG = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, 1, 2, 3};

    @Autowired
    MockMvc mvc;

    @Test
    void uploadsListsServesAndDeletesAPhoto() throws Exception {
        String created = mvc.perform(multipart("/api/photos")
                        .file(new MockMultipartFile("file", "me.jpg", "image/jpeg", JPEG))
                        .param("date", "2026-12-09")
                        .param("pose", "front")
                        .header(HttpHeaders.AUTHORIZATION, AUTH))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.date").value("2026-12-09"))
                .andExpect(jsonPath("$.pose").value("front"))
                .andReturn().getResponse().getContentAsString();
        String id = JsonPath.read(created, "$.id");

        mvc.perform(get("/api/photos").header(HttpHeaders.AUTHORIZATION, AUTH))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.id == '" + id + "')].pose").value("front"));

        mvc.perform(get("/api/photos/" + id).header(HttpHeaders.AUTHORIZATION, AUTH))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.CONTENT_TYPE, "image/jpeg"))
                .andExpect(content().bytes(JPEG));

        mvc.perform(delete("/api/photos/" + id).header(HttpHeaders.AUTHORIZATION, AUTH))
                .andExpect(status().isNoContent());
        mvc.perform(get("/api/photos/" + id).header(HttpHeaders.AUTHORIZATION, AUTH))
                .andExpect(status().isNotFound());
    }

    @Test
    void refusesOtherFilesUnknownPosesAndStrangers() throws Exception {
        mvc.perform(multipart("/api/photos")
                        .file(new MockMultipartFile("file", "x.txt", "text/plain", "hi".getBytes()))
                        .param("date", "2026-12-09").param("pose", "front")
                        .header(HttpHeaders.AUTHORIZATION, AUTH))
                .andExpect(status().isBadRequest());
        mvc.perform(multipart("/api/photos")
                        .file(new MockMultipartFile("file", "me.jpg", "image/jpeg", JPEG))
                        .param("date", "2026-12-09").param("pose", "upside-down")
                        .header(HttpHeaders.AUTHORIZATION, AUTH))
                .andExpect(status().isBadRequest());
        mvc.perform(get("/api/photos")).andExpect(status().isUnauthorized());
    }
}
