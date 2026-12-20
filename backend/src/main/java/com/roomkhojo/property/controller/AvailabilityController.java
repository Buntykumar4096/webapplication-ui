package com.roomkhojo.property.controller;
import java.time.LocalDateTime;
import java.util.Map;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.security.core.Authentication;
import com.roomkhojo.property.service.AvailabilityService;
@RestController @RequestMapping("/api/v1")
public class AvailabilityController {
 private final AvailabilityService service;public AvailabilityController(AvailabilityService service){this.service=service;}
 @GetMapping("/properties/{id}/vacancy") public Map<String,Object> state(Authentication auth,@PathVariable long id){return service.state(Long.parseLong(auth.getName()),id);}
 @PutMapping("/properties/{id}/vacancy/subscription") public void subscribe(Authentication auth,@PathVariable long id){service.subscribe(Long.parseLong(auth.getName()),id,true);}
 @DeleteMapping("/properties/{id}/vacancy/subscription") public void unsubscribe(Authentication auth,@PathVariable long id){service.subscribe(Long.parseLong(auth.getName()),id,false);}
 @GetMapping("/owner/properties/{id}/interest") public Map<String,Object> interest(Authentication auth,@PathVariable long id){return service.interest(Long.parseLong(auth.getName()),id);}
 public record VisitRequest(@NotNull LocalDateTime requestedFor){}
 @PostMapping("/properties/{id}/visits") public Map<String,Long> visit(Authentication auth,@PathVariable long id,@Valid @RequestBody VisitRequest body){return Map.of("id",service.requestVisit(Long.parseLong(auth.getName()),id,body.requestedFor()));}
 public record VisitAction(@NotBlank @Pattern(regexp="CONFIRMED|DECLINED|CANCELLED") String status){}
 @PutMapping("/properties/{id}/visits/{visit}") public void action(Authentication auth,@PathVariable long id,@PathVariable long visit,@Valid @RequestBody VisitAction body){service.visitAction(Long.parseLong(auth.getName()),id,visit,body.status());}
}
