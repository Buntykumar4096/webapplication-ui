package com.roomkhojo.config;

import jakarta.servlet.DispatcherType;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

import com.roomkhojo.security.ApiRequestHeaderFilter;
import com.roomkhojo.security.TokenFilter;

@Configuration
public class SecurityConfig {

    @Bean
    PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    @org.springframework.boot.autoconfigure.condition.ConditionalOnWebApplication(type=org.springframework.boot.autoconfigure.condition.ConditionalOnWebApplication.Type.SERVLET)
    SecurityFilterChain security(HttpSecurity http, TokenFilter tokenFilter, com.roomkhojo.admin.service.AdminAuthService adminAuth) throws Exception {
        return http.csrf(csrf -> csrf.disable())
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .exceptionHandling(errors -> errors.authenticationEntryPoint((request,response,error) -> response.sendError(request.getRequestURI().startsWith("/api/v1/admin/") ? 401 : 403)))
                .authorizeHttpRequests(authorize -> authorize
                        .dispatcherTypeMatchers(DispatcherType.ERROR).permitAll()
                        .requestMatchers("/api/v1/admin/auth/login", "/api/v1/admin/auth/verify").permitAll()
                        .requestMatchers("/api/v1/admin/**").hasAuthority("ADMIN_MFA")
                        .requestMatchers(HttpMethod.GET, "/healthz", "/ws/communications").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/v1/properties", "/api/v1/properties/images/*").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/v1/properties/*/qr-visit").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/v1/locations/reverse").permitAll()
                        .requestMatchers("/api/v1/auth/register", "/api/v1/auth/login", "/api/v1/auth/refresh",
                                "/api/v1/auth/options", "/api/v1/auth/forgot-password", "/api/v1/auth/verify-otp", "/api/v1/auth/reset-password", "/api/v1/auth/google", "/api/v1/auth/google/challenge",
                                "/api/v1/auth/logout", "/api/v1/auth/suspension", "/v3/api-docs/**", "/swagger-ui/**", "/swagger-ui.html")
                        .permitAll().anyRequest().authenticated())
                .addFilterBefore(new ApiRequestHeaderFilter(), UsernamePasswordAuthenticationFilter.class)
                .addFilterBefore(tokenFilter, UsernamePasswordAuthenticationFilter.class)
                .addFilterAfter(new com.roomkhojo.admin.security.AdminSessionFilter(adminAuth), TokenFilter.class).build();
    }
}
