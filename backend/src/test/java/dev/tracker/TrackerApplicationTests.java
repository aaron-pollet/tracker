package dev.tracker;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;

@Import(TestcontainersConfiguration.class)
@SpringBootTest(properties = "tracker.api-token=test-token")
class TrackerApplicationTests {

	@Test
	void contextLoads() {
	}

}
