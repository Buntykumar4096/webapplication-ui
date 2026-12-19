package com.roomkhojo.security;

import java.io.IOException;
import java.util.List;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import com.roomkhojo.auth.repository.AuthRepository;
import com.roomkhojo.auth.service.TokenService;

@Component
public class TokenFilter extends OncePerRequestFilter {

    private final TokenService tokens;
    private final AuthRepository repository;

    public TokenFilter(TokenService tokens, AuthRepository repository) {
        this.tokens = tokens;
        this.repository = repository;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String header = request.getHeader("Authorization");
        if (header != null && header.startsWith("Bearer ")) {
            try {
                long userId = tokens.verifyAccessToken(header.substring(7));
                if (repository.isActive(userId) && repository.sessionVersion(userId) == tokens.accessVersion(header.substring(7))) {
                    SecurityContextHolder.getContext().setAuthentication(
                            new UsernamePasswordAuthenticationToken(Long.toString(userId), null, List.of()));
                }
            } catch (RuntimeException ex) {
                SecurityContextHolder.clearContext();
            }
        }
        chain.doFilter(request, response);
    }
}
