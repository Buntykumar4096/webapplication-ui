package com.roomkhojo.admin.security;
import java.io.IOException;
import java.util.List;
import jakarta.servlet.*;
import jakarta.servlet.http.*;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import com.roomkhojo.admin.service.AdminAuthService;

public class AdminSessionFilter extends OncePerRequestFilter {
    private final AdminAuthService service;
    public AdminSessionFilter(AdminAuthService service){this.service=service;}
    public static String cookie(HttpServletRequest request) {
        if(request.getCookies()!=null)for(Cookie cookie:request.getCookies())if("rk_admin".equals(cookie.getName()))return cookie.getValue();
        return null;
    }
    @Override protected void doFilterInternal(HttpServletRequest request,HttpServletResponse response,FilterChain chain) throws ServletException,IOException {
        if(request.getRequestURI().startsWith("/api/v1/admin/")) {
            SecurityContextHolder.clearContext();
            Long id=service.sessionUser(cookie(request));
            if(id!=null)SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(id.toString(),null,List.of(new SimpleGrantedAuthority("ADMIN_MFA"))));
            response.setHeader("Cache-Control","no-store");
        }
        chain.doFilter(request,response);
    }
}
