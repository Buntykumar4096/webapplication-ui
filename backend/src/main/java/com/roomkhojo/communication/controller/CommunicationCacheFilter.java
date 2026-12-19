package com.roomkhojo.communication.controller;
import jakarta.servlet.*;import jakarta.servlet.http.*;import java.io.IOException;import org.springframework.stereotype.Component;import org.springframework.web.filter.OncePerRequestFilter;
@Component public class CommunicationCacheFilter extends OncePerRequestFilter {
 @Override protected void doFilterInternal(HttpServletRequest request,HttpServletResponse response,FilterChain chain)throws ServletException,IOException{if(request.getRequestURI().startsWith("/api/v1/communications")){response.setHeader("Cache-Control","no-store, private");response.setHeader("Pragma","no-cache");}chain.doFilter(request,response);}
}
