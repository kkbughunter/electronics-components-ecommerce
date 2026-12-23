package com.astraval.ecommercebackend.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

import com.astraval.ecommercebackend.config.security.RestAccessDeniedHandler;
import com.astraval.ecommercebackend.config.security.RestAuthenticationEntryPoint;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity
public class SecurityConfig {

    private final JwtAuthenticationFilter jwtAuthenticationFilter;
    private final CorsConfig corsConfig;
    private final RestAuthenticationEntryPoint restAuthenticationEntryPoint;
    private final RestAccessDeniedHandler restAccessDeniedHandler;

    public SecurityConfig(
            JwtAuthenticationFilter jwtAuthenticationFilter,
            CorsConfig corsConfig,
            RestAuthenticationEntryPoint restAuthenticationEntryPoint,
            RestAccessDeniedHandler restAccessDeniedHandler) {
        this.jwtAuthenticationFilter = jwtAuthenticationFilter;
        this.corsConfig = corsConfig;
        this.restAuthenticationEntryPoint = restAuthenticationEntryPoint;
        this.restAccessDeniedHandler = restAccessDeniedHandler;
    }

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        http.csrf(csrf -> csrf.disable())
                .cors(cors -> cors.configurationSource(corsConfig.corsConfigurationSource()))
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers("/api/auth/**", "/api/test/**", "/error").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/payments/razorpay/webhook", "/api/payments/cashfree/webhook").permitAll()
                        .requestMatchers("/api/admin/payment-gateways", "/api/admin/payment-gateways/**").hasRole("SUPER_ADMIN")
                        .requestMatchers("/v3/api-docs/**", "/swagger-ui/**", "/swagger-ui.html").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/products/*/reviews").hasAnyRole("USER", "SUPER_ADMIN")
                        .requestMatchers(HttpMethod.POST, "/api/products/*/reviews").hasRole("USER")
                        .requestMatchers(HttpMethod.GET, "/api/products/**", "/api/categories/**", "/api/home-sliders/**", "/api/main-banners/**").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/elite-shopper/events", "/api/elite-shopper/events/**", "/api/innovation", "/api/innovation/**", "/api/our-products", "/api/our-products/**", "/api/seo/**", "/api/site-theme", "/api/locations/**").permitAll()
                        .requestMatchers("/api/products/**", "/api/categories/**").hasRole("SUPER_ADMIN")
                        .requestMatchers("/api/admin/orders", "/api/admin/orders/", "/api/admin/orders/*/status", "/api/admin/orders/*/status/",
                                "/api/admin/orders/shipping-labels",
                                "/api/orders/admin", "/api/orders/admin/", "/api/orders/admin/*/status", "/api/orders/admin/*/status/")
                        .hasAnyRole("ADMIN", "SUPER_ADMIN")
                        .requestMatchers("/api/admin/**").hasRole("SUPER_ADMIN")
                        .requestMatchers(HttpMethod.GET, "/api/payments/orders/**").hasAnyRole("USER", "SUPER_ADMIN")
                        .requestMatchers("/api/payments/**").hasRole("USER")
                        .requestMatchers(HttpMethod.GET, "/api/orders/**").hasAnyRole("USER", "ADMIN", "SUPER_ADMIN")
                        .requestMatchers("/api/cart/**", "/api/orders/**", "/api/checkout/**", "/api/user/**").hasRole("USER")
                        .anyRequest().authenticated())
                .exceptionHandling(ex -> ex
                        .authenticationEntryPoint(restAuthenticationEntryPoint)
                        .accessDeniedHandler(restAccessDeniedHandler))
                .addFilterBefore(jwtAuthenticationFilter, UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }
}
