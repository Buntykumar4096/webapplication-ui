package com.roomkhojo.auth.controller;
import java.util.Map;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import com.roomkhojo.auth.service.SuspensionAppealService;
@RestController
@RequestMapping("/api/v1/auth/suspension")
public class SuspensionAppealController {
 private final SuspensionAppealService service;
 public SuspensionAppealController(SuspensionAppealService service){this.service=service;}
 public record Request(@NotBlank @Email @Size(max=254) String email,@NotBlank @Size(max=100) String password,@Size(min=20,max=2000) String message){}
 @PostMapping public ResponseEntity<Map<String,Object>> access(@Valid @RequestBody Request body,HttpServletRequest request){
  service.limit(body.email(),request.getRemoteAddr());return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(service.access(body.email(),body.password(),body.message()));
 }
}
