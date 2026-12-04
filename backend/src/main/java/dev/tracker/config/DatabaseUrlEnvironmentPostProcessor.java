package dev.tracker.config;

import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.springframework.boot.EnvironmentPostProcessor;
import org.springframework.boot.SpringApplication;
import org.springframework.core.Ordered;
import org.springframework.core.env.ConfigurableEnvironment;
import org.springframework.core.env.MapPropertySource;

/**
 * Lets the app use Neon's connection strings directly. Neon (and `neon env pull`) provide libpq-style URLs:
 *
 * <pre>DATABASE_URL_UNPOOLED=postgresql://user:password@host/db?sslmode=require&amp;channel_binding=require</pre>
 *
 * which JDBC can't read. This turns them into spring.datasource.url / username / password.
 *
 * <ul>
 *   <li>Explicit config wins: if spring.datasource.url is set anywhere (e.g. the local profile), nothing happens.
 *   <li>The direct (unpooled) URL is preferred: Flyway takes a session-level advisory lock while migrating, which
 *       Neon's transaction-mode pooler doesn't keep, and with a 3-connection Hikari pool the app doesn't need it.
 * </ul>
 */
public class DatabaseUrlEnvironmentPostProcessor implements EnvironmentPostProcessor, Ordered {

    static final String SOURCE = "trackerDatabaseUrl";

    @Override
    public void postProcessEnvironment(ConfigurableEnvironment env, SpringApplication application) {
        if (env.containsProperty("spring.datasource.url")) {
            return;
        }
        String url = Stream.of("DATABASE_URL_UNPOOLED", "DATABASE_URL")
                .map(env::getProperty)
                .filter(v -> v != null && !v.isBlank())
                .findFirst()
                .orElse(null);
        if (url != null) {
            env.getPropertySources().addLast(new MapPropertySource(SOURCE, toDatasourceProperties(url)));
        }
    }

    /** postgresql://user:pass@host[:port]/db?params -> JDBC url + separate credentials. */
    static Map<String, Object> toDatasourceProperties(String databaseUrl) {
        URI uri = URI.create(databaseUrl.strip().replaceAll("^['\"]|['\"]$", ""));
        if (!"postgres".equals(uri.getScheme()) && !"postgresql".equals(uri.getScheme())) {
            throw new IllegalArgumentException("DATABASE_URL must start with postgres:// or postgresql://");
        }
        StringBuilder jdbc = new StringBuilder("jdbc:postgresql://").append(uri.getHost());
        if (uri.getPort() > 0) {
            jdbc.append(':').append(uri.getPort());
        }
        jdbc.append(uri.getRawPath());
        if (uri.getRawQuery() != null && !uri.getRawQuery().isBlank()) {
            // libpq spells it channel_binding; pgjdbc uses channelBinding.
            String query = Stream.of(uri.getRawQuery().split("&"))
                    .map(p -> p.startsWith("channel_binding=") ? "channelBinding=" + p.substring(16) : p)
                    .collect(Collectors.joining("&"));
            jdbc.append('?').append(query);
        }

        Map<String, Object> props = new LinkedHashMap<>();
        props.put("spring.datasource.url", jdbc.toString());
        String userInfo = uri.getRawUserInfo();
        if (userInfo != null) {
            int colon = userInfo.indexOf(':');
            props.put("spring.datasource.username", decode(colon < 0 ? userInfo : userInfo.substring(0, colon)));
            if (colon >= 0) {
                props.put("spring.datasource.password", decode(userInfo.substring(colon + 1)));
            }
        }
        return props;
    }

    private static String decode(String s) {
        return URLDecoder.decode(s, StandardCharsets.UTF_8);
    }

    /** After config files are loaded, so explicit spring.datasource.* settings are visible. */
    @Override
    public int getOrder() {
        return Ordered.LOWEST_PRECEDENCE;
    }
}
