package dev.tracker.config;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.boot.SpringApplication;
import org.springframework.mock.env.MockEnvironment;

class DatabaseUrlEnvironmentPostProcessorTests {

    private final DatabaseUrlEnvironmentPostProcessor processor = new DatabaseUrlEnvironmentPostProcessor();

    @Test
    void convertsNeonUrlToJdbcAndCredentials() {
        Map<String, Object> p = DatabaseUrlEnvironmentPostProcessor.toDatasourceProperties(
                "postgresql://app_user:p%40ss%2Fw0rd@ep-x-123.eu-central-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require");
        assertThat(p).containsEntry("spring.datasource.url",
                        "jdbc:postgresql://ep-x-123.eu-central-1.aws.neon.tech/neondb?sslmode=require&channelBinding=require")
                .containsEntry("spring.datasource.username", "app_user")
                .containsEntry("spring.datasource.password", "p@ss/w0rd");
    }

    @Test
    void keepsPortAndAcceptsQuotedValues() {
        Map<String, Object> p = DatabaseUrlEnvironmentPostProcessor.toDatasourceProperties("'postgres://u:p@localhost:5433/db'");
        assertThat(p).containsEntry("spring.datasource.url", "jdbc:postgresql://localhost:5433/db");
    }

    @Test
    void rejectsNonPostgresUrls() {
        assertThatThrownBy(() -> DatabaseUrlEnvironmentPostProcessor.toDatasourceProperties("mysql://u:p@h/db"))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void prefersUnpooledUrl() {
        MockEnvironment env = new MockEnvironment()
                .withProperty("DATABASE_URL", "postgresql://u:p@pooler.example/db")
                .withProperty("DATABASE_URL_UNPOOLED", "postgresql://u:p@direct.example/db");
        processor.postProcessEnvironment(env, new SpringApplication());
        assertThat(env.getProperty("spring.datasource.url")).isEqualTo("jdbc:postgresql://direct.example/db");
    }

    @Test
    void explicitDatasourceUrlWins() {
        MockEnvironment env = new MockEnvironment()
                .withProperty("spring.datasource.url", "jdbc:postgresql://localhost:5432/tracker")
                .withProperty("DATABASE_URL", "postgresql://u:p@pooler.example/db");
        processor.postProcessEnvironment(env, new SpringApplication());
        assertThat(env.getProperty("spring.datasource.url")).isEqualTo("jdbc:postgresql://localhost:5432/tracker");
        assertThat(env.getPropertySources().contains(DatabaseUrlEnvironmentPostProcessor.SOURCE)).isFalse();
    }

    @Test
    void doesNothingWithoutDatabaseUrl() {
        MockEnvironment env = new MockEnvironment();
        processor.postProcessEnvironment(env, new SpringApplication());
        assertThat(env.containsProperty("spring.datasource.url")).isFalse();
    }
}
