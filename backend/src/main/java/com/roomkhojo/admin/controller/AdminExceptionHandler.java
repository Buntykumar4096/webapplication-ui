package com.roomkhojo.admin.controller;
import java.util.Map;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.bind.MethodArgumentNotValidException;
@RestControllerAdvice(assignableTypes=AdminController.class)
public class AdminExceptionHandler {
 @ExceptionHandler(ResponseStatusException.class) public ResponseEntity<Map<String,String>> status(ResponseStatusException ex){return ResponseEntity.status(ex.getStatusCode()).body(Map.of("message",ex.getReason()==null?"Request denied":ex.getReason()));}
 @ExceptionHandler({MethodArgumentNotValidException.class,IllegalArgumentException.class}) public ResponseEntity<Map<String,String>> validation(Exception ex){return ResponseEntity.badRequest().body(Map.of("message","Check the required fields and their format."));}
 @ExceptionHandler(io.jsonwebtoken.JwtException.class) public ResponseEntity<Map<String,String>> token(Exception ex){return ResponseEntity.status(401).body(Map.of("message","Administrator challenge expired or invalid. Sign in again."));}
 @ExceptionHandler(Exception.class) public ResponseEntity<Map<String,String>> failure(Exception ex){return ResponseEntity.status(500).body(Map.of("message","Unable to complete the administrative request. Please try again."));}
}
