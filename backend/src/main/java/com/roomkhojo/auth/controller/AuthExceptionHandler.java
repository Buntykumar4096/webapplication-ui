package com.roomkhojo.auth.controller;
import java.util.Map;import org.springframework.web.bind.annotation.*;import org.springframework.http.*;import org.springframework.web.server.ResponseStatusException;import org.springframework.web.bind.MethodArgumentNotValidException;
@RestControllerAdvice(assignableTypes={AuthController.class,IdentityController.class}) public class AuthExceptionHandler {
 @ExceptionHandler(ResponseStatusException.class) public ResponseEntity<Map<String,String>> status(ResponseStatusException ex){return ResponseEntity.status(ex.getStatusCode()).cacheControl(CacheControl.noStore()).body(Map.of("message",ex.getReason()==null?"Request denied":ex.getReason()));}
 @ExceptionHandler(MethodArgumentNotValidException.class) public ResponseEntity<Map<String,String>> validation(){return ResponseEntity.badRequest().body(Map.of("message","Check all required fields and their format."));}
}
