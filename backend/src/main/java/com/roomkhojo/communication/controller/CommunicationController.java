package com.roomkhojo.communication.controller;
import java.util.*;import java.time.LocalDate;
import jakarta.validation.Valid;import jakarta.validation.constraints.*;
import org.springframework.web.bind.annotation.*;import org.springframework.security.core.Authentication;
import com.roomkhojo.communication.service.*;
@RestController @RequestMapping("/api/v1/communications")
public class CommunicationController {
 private final CommunicationService service;private final WebPushService push;
 public CommunicationController(CommunicationService service,WebPushService push){this.service=service;this.push=push;}
 private long id(Authentication a){return Long.parseLong(a.getName());}
 public record Start(@Positive long roomId){}
 public record Message(@NotBlank @Size(max=2000) String body,@NotBlank @Size(max=36) String clientId){}
 public record Read(@Positive long through){}
 public record Settings(boolean archived,boolean muted,boolean blocked){}
 public record Report(@NotBlank @Size(min=10,max=1000) String reason){}
 public record Offer(@NotBlank String action,Long previous,Integer version,long amountPaise,LocalDate moveIn,int stayMonths,@Size(max=500) String remarks,@NotBlank @Size(max=36) String clientId){}
 public record Preference(boolean messages,boolean offers,boolean pushEnabled,boolean previews){}
 public record Subscription(@NotBlank @Size(max=2048) String endpoint,@NotBlank @Size(max=200) String p256dh,@NotBlank @Size(max=100) String auth){}
 public record Endpoint(@NotBlank @Size(max=2048) String endpoint){}
 @PostMapping("/conversations") public Map<String,Long> start(Authentication a,@Valid @RequestBody Start b){return Map.of("id",service.start(id(a),b.roomId()));}
 @GetMapping("/conversations") public Object inbox(Authentication a,@RequestParam(defaultValue="") String search,@RequestParam(required=false) Long room,@RequestParam(defaultValue="false") boolean unread,@RequestParam(defaultValue="false") boolean archived,@RequestParam(defaultValue="0") int page){return service.inbox(id(a),search,room,unread,archived,page);}
 @GetMapping("/conversations/{target}/messages") public Object messages(Authentication a,@PathVariable long target,@RequestParam(required=false) Long before){return service.messages(id(a),target,before);}
 @PostMapping("/conversations/{target}/messages") public Object send(Authentication a,@PathVariable long target,@Valid @RequestBody Message b){return Map.of("id",service.send(id(a),target,b.body(),b.clientId()));}
 @PostMapping("/conversations/{target}/read") public void read(Authentication a,@PathVariable long target,@Valid @RequestBody Read b){service.read(id(a),target,b.through());}
 @PostMapping("/conversations/{target}/settings") public void settings(Authentication a,@PathVariable long target,@RequestBody Settings b){service.settings(id(a),target,b.archived(),b.muted(),b.blocked());}
 @PostMapping("/conversations/{target}/report") public void report(Authentication a,@PathVariable long target,@Valid @RequestBody Report b){service.report(id(a),target,b.reason());}
 @PostMapping("/conversations/{target}/offers") public Object offer(Authentication a,@PathVariable long target,@Valid @RequestBody Offer b){throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.GONE,"Rent offers have been removed. Discuss rent in messages.");}
 @GetMapping("/offers") public Object offers(Authentication a,@RequestParam(required=false) Long conversation,@RequestParam(required=false) Long room,@RequestParam(defaultValue="") String status,@RequestParam(defaultValue="0") int page){return service.offers(id(a),conversation,room,status,page);}
 @GetMapping("/notifications") public Object notifications(Authentication a,@RequestParam(defaultValue="0") int page){return service.notifications(id(a),page);}
 @PostMapping("/notifications/read-all") public void all(Authentication a){service.notificationAction(id(a),null,false);}
 @PostMapping("/notifications/{target}/read") public void readNotification(Authentication a,@PathVariable long target){service.notificationAction(id(a),target,false);}
 @DeleteMapping("/notifications/{target}") public void deleteNotification(Authentication a,@PathVariable long target){service.notificationAction(id(a),target,true);}
 @GetMapping("/counts") public Object counts(Authentication a){return service.counts(id(a));}
 @GetMapping("/preferences") public Object preferences(Authentication a){return service.preferences(id(a));}
 @PostMapping("/preferences") public void preferences(Authentication a,@RequestBody Preference b){service.preferences(id(a),b.messages(),b.offers(),b.pushEnabled(),b.previews());}
 @PostMapping("/ticket") public Object ticket(Authentication a){service.limit(id(a));return Map.of("ticket",service.ticket(id(a)));}
 @GetMapping("/push/key") public Object key(){return Map.of("publicKey",push.publicKey());}
 @PostMapping("/push/subscriptions") public Object subscription(Authentication a,@Valid @RequestBody Subscription b){service.limit(id(a));return Map.of("deviceToken",push.subscribe(id(a),b.endpoint(),b.p256dh(),b.auth()));}
 @PostMapping("/push/unsubscribe") public void unsubscribe(Authentication a,@Valid @RequestBody Endpoint b){push.unsubscribe(id(a),b.endpoint());}
}
