package dev.tracker.config;

import dev.tracker.security.ApiTokenFilter;
import java.util.Arrays;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;
import org.springframework.web.filter.CorsFilter;

/**
 * CORS runs before the token check, so preflight requests (which never carry the token)
 * succeed and 401 responses still carry CORS headers the browser can read.
 */
@Configuration
public class WebConfig {

    @Bean
    FilterRegistrationBean<CorsFilter> corsFilter(@Value("${tracker.cors-origins}") String origins) {
        CorsConfiguration cors = new CorsConfiguration();
        cors.setAllowedOrigins(Arrays.stream(origins.split(",")).map(String::strip).filter(s -> !s.isEmpty()).toList());
        cors.setAllowedMethods(List.of("GET", "PUT", "DELETE", "OPTIONS"));
        cors.setAllowedHeaders(List.of("Authorization", "Content-Type"));
        cors.setMaxAge(86400L);
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/api/**", cors);

        FilterRegistrationBean<CorsFilter> reg = new FilterRegistrationBean<>(new CorsFilter(source));
        reg.addUrlPatterns("/api/*");
        reg.setOrder(0);
        return reg;
    }

    @Bean
    FilterRegistrationBean<ApiTokenFilter> apiTokenFilter(@Value("${tracker.api-token:}") String token) {
        FilterRegistrationBean<ApiTokenFilter> reg = new FilterRegistrationBean<>(new ApiTokenFilter(token));
        reg.addUrlPatterns("/api/*");
        reg.setOrder(1);
        return reg;
    }
}
