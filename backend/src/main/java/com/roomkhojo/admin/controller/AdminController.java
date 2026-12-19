package com.roomkhojo.admin.controller;
import java.util.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import jakarta.servlet.http.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import com.roomkhojo.admin.service.*;
import com.roomkhojo.admin.security.AdminSessionFilter;

@RestController
@RequestMapping("/api/v1/admin")
public class AdminController {
 private final AdminAuthService auth; private final AdminService service; private final boolean secure;
 public AdminController(AdminAuthService auth,AdminService service,@Value("${app.cookie-secure}") boolean secure){this.auth=auth;this.service=service;this.secure=secure;}
 public record Login(@NotBlank @Email @Size(max=254) String email,@NotBlank @Size(max=100) String password){}
 public record Verify(@NotBlank @Size(max=4096) String challenge,@Pattern(regexp="[0-9]{6}") String code){}
 public record Block(boolean blocked,@NotNull @Size(max=1000) String reason){}
 public record Delete(@NotBlank @Size(max=1000) String reason){}
 public record Appeal(@NotBlank String status,@NotBlank @Size(max=1000) String response){}
 public record Moderate(@NotBlank String status,@NotBlank String expectedStatus,@NotNull @Size(max=1000) String reason){}
 public record Report(@NotBlank String status,@NotNull @Size(max=2000) String remarks,@NotNull @Size(max=1000) String reason){}
 public record Create(@NotBlank @Size(max=100) String name,@NotBlank @Email @Size(max=254) String email,@NotNull Set<String> permissions){}
 public record Update(@NotBlank String status,@NotNull Set<String> permissions){}
 public record Sensitive(@NotBlank @Size(max=100) String currentPassword,@NotBlank @Pattern(regexp="[0-9]{6}") String code){}
 public record Profile(@NotBlank @Size(max=100) String name,@NotNull @Size(max=30) String mobile,@NotBlank String currentPassword,@NotBlank String code,@NotNull @Size(max=72) String newPassword,boolean resetMfa){}
 private long id(Authentication a){return Long.parseLong(a.getName());}
 private void cookie(HttpServletResponse response,String value,long seconds){response.addHeader("Set-Cookie",ResponseCookie.from("rk_admin",value).httpOnly(true).secure(secure).sameSite("Strict").path("/api/v1/admin").maxAge(seconds).build().toString());}
 @PostMapping("/auth/login") public Map<String,Object> login(@Valid @RequestBody Login body,HttpServletRequest request){return auth.login(body.email(),body.password(),request.getRemoteAddr());}
 @PostMapping("/auth/verify") public Map<String,Object> verify(@Valid @RequestBody Verify body,HttpServletRequest request,HttpServletResponse response){cookie(response,auth.complete(body.challenge(),body.code(),request.getRemoteAddr()),1800);return Map.of("authenticated",true);}
 @GetMapping("/auth/me") public Map<String,Object> me(Authentication a){return auth.me(id(a));}
 @PostMapping("/auth/logout") public void logout(HttpServletRequest request,HttpServletResponse response){auth.logout(AdminSessionFilter.cookie(request));cookie(response,"",0);}
 @GetMapping("/images/{target}") public ResponseEntity<byte[]> image(Authentication a,@PathVariable long target) throws java.io.IOException{return ResponseEntity.ok().contentType(MediaType.IMAGE_JPEG).cacheControl(CacheControl.noStore()).body(service.image(id(a),target));}
 @GetMapping("/dashboard") public Map<String,Object> dashboard(Authentication a){return service.dashboard(id(a));}
 @GetMapping("/{module:users|listings|reports|admins|logs}") public Map<String,Object> list(Authentication a,@PathVariable String module,@RequestParam(defaultValue="") String search,@RequestParam(defaultValue="") String status,@RequestParam(defaultValue="0") int page,@RequestParam(defaultValue="20") int size,@RequestParam(defaultValue="") String type,@RequestParam(defaultValue="") String from,@RequestParam(defaultValue="") String to){return service.list(id(a),module,search,status,page,size,type,from,to);}
 @GetMapping("/{module:users|listings}/{target}") public Map<String,Object> detail(Authentication a,@PathVariable String module,@PathVariable long target){return service.detail(id(a),module,target);}
 @PostMapping("/users/{target}/status") public void block(Authentication a,@PathVariable long target,@Valid @RequestBody Block b){service.block(id(a),target,b.blocked(),b.reason());}
 @PostMapping("/listings/{target}/delete") public void delete(Authentication a,@PathVariable long target,@Valid @RequestBody Delete b){service.deleteListing(id(a),target,b.reason());}
 @PostMapping("/users/{target}/appeals/{appeal}") public void appeal(Authentication a,@PathVariable long target,@PathVariable long appeal,@Valid @RequestBody Appeal b){service.reviewAppeal(id(a),target,appeal,b.status(),b.response());}
 @PostMapping("/listings/{target}/moderation") public void moderate(Authentication a,@PathVariable long target,@Valid @RequestBody Moderate b){service.moderate(id(a),target,b.status(),b.expectedStatus(),b.reason());}
 @PostMapping("/reports/{target}/status") public void report(Authentication a,@PathVariable long target,@Valid @RequestBody Report b){service.report(id(a),target,b.status(),b.remarks(),b.reason());}
 @PostMapping("/admins") public Map<String,String> create(Authentication a,@Valid @RequestBody Create b){return Map.of("temporaryPassword",service.createAdmin(id(a),b.name(),b.email(),b.permissions()));}
 @PostMapping("/admins/{target}") public void update(Authentication a,@PathVariable long target,@Valid @RequestBody Update b){service.updateAdmin(id(a),target,b.status(),b.permissions());}
 @PostMapping("/admins/{target}/revoke") public void revoke(Authentication a,@PathVariable long target){service.revokeAdmin(id(a),target);}
 @PostMapping("/admins/{target}/reset") public Map<String,String> reset(Authentication a,@PathVariable long target,@Valid @RequestBody Sensitive b){auth.limit("sensitive-admin:"+id(a));return Map.of("temporaryPassword",service.resetAdmin(id(a),target,b.currentPassword(),b.code()));}
 @PostMapping("/profile") public void profile(Authentication a,@Valid @RequestBody Profile b,HttpServletResponse response){auth.limit("sensitive-admin:"+id(a));service.profile(id(a),b.name(),b.mobile(),b.currentPassword(),b.code(),b.newPassword(),b.resetMfa());cookie(response,"",0);}
}
