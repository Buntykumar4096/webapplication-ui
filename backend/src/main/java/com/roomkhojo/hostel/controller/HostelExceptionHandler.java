package com.roomkhojo.hostel.controller;

import java.util.Map;

import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.server.ResponseStatusException;

@RestControllerAdvice(assignableTypes={HostelController.class,HostelPremiumController.class})
public class HostelExceptionHandler {
    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<Map<String,String>> status(ResponseStatusException exception) {
        String message=exception.getReason()==null?"Request denied":exception.getReason();
        return ResponseEntity.status(exception.getStatusCode())
            .cacheControl(CacheControl.noStore()).body(Map.of("message",message));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String,String>> validation(MethodArgumentNotValidException exception) {
        String message=exception.getBindingResult().getFieldErrors().stream()
            .map(error->error.getField()+": "+error.getDefaultMessage()).findFirst()
            .orElseGet(()->exception.getBindingResult().getGlobalErrors().stream()
                .map(error->error.getDefaultMessage()).findFirst()
                .orElse("Check the required hostel details."));
        return ResponseEntity.badRequest().cacheControl(CacheControl.noStore())
            .body(Map.of("message",message));
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Map<String,String>> invalidArgument(IllegalArgumentException exception) {
        return ResponseEntity.badRequest().cacheControl(CacheControl.noStore())
            .body(Map.of("message",exception.getMessage()==null?"Invalid request":exception.getMessage()));
    }
}
