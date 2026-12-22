package com.roomkhojo.admin.service;

import java.util.*;
import java.time.LocalDate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import com.roomkhojo.admin.repository.AdminRepository;
import com.roomkhojo.auth.repository.AuthRepository;
import com.roomkhojo.auth.service.TokenService;

@Service
public class AdminService {
    private final AdminRepository repository;
    private final AdminAuthService auth;
    private final AuthRepository users;
    private final PasswordEncoder passwords;
    private final TokenService tokens;
    private final com.roomkhojo.common.storage.PhotoStorage photos;
    public static final Set<String> PERMISSIONS=Set.of(
        "USERS","LISTINGS","REPORTS","LOGS","SERVICES","LOCATIONS","PRICING",
        "PACKAGES","PUBLISH_CONFIG","AUDIT"
    );
    public AdminService(AdminRepository repository,AdminAuthService auth,AuthRepository users,PasswordEncoder passwords,TokenService tokens,com.roomkhojo.common.storage.PhotoStorage photos) {
        this.repository=repository;this.auth=auth;this.users=users;this.passwords=passwords;this.tokens=tokens;this.photos=photos;
    }
    public byte[] image(long actor,long id) throws java.io.IOException {
        auth.require(actor,"LISTINGS");var keys=repository.jdbc().queryForList("SELECT storage_key FROM property_images WHERE property_image_id=:id AND status='ACTIVE'",Map.of("id",id),String.class);
        if(keys.isEmpty())throw new ResponseStatusException(HttpStatus.NOT_FOUND);return photos.read(keys.get(0));
    }
    private ResponseStatusException bad(String text){return new ResponseStatusException(HttpStatus.BAD_REQUEST,text);}
    public void requireDashboard(long actor){if(!repository.administrative(actor))throw new ResponseStatusException(HttpStatus.FORBIDDEN);}
    @Transactional(readOnly=true)
    public Map<String,Object> dashboard(long actor) {
        requireDashboard(actor);var j=repository.jdbc();
        var counts=j.queryForMap("""
            SELECT (SELECT COUNT(*) FROM users WHERE is_active=TRUE) users,
            (SELECT COUNT(DISTINCT owner_user_id) FROM properties WHERE is_active=TRUE) owners,
            (SELECT COUNT(*) FROM properties WHERE is_active=TRUE) listings,
            (SELECT COUNT(*) FROM properties p JOIN users u ON u.user_id=p.owner_user_id WHERE p.is_active=TRUE AND p.status='PUBLISHED' AND p.moderation_status='APPROVED' AND u.is_active=TRUE AND u.status='ACTIVE') activeListings,
            (SELECT COUNT(*) FROM properties WHERE is_active=TRUE AND moderation_status='PENDING_REVIEW') pending,
            (SELECT COUNT(*) FROM users WHERE status='BLOCKED') blocked,
            (SELECT COUNT(*) FROM feedback WHERE category<>'GENERAL_FEEDBACK' AND status IN ('OPEN','IN_REVIEW')) openReports,
            (SELECT COUNT(*) FROM feedback WHERE category='GENERAL_FEEDBACK' AND status IN ('OPEN','IN_REVIEW')) unresolvedFeedback
            """,Map.of());
        var result=new HashMap<String,Object>();result.put("counts",counts);
        for(String module:List.of("users","listings","reports")) {
            String permission=module.equals("users")?"USERS":module.equals("listings")?"LISTINGS":"REPORTS";
            result.put(module,repository.permissions(actor).contains(permission)?list(actor,module,"","",0,5,"","","").get("items"):List.of());
        }
        return result;
    }
    @Transactional(readOnly=true)
    public Map<String,Object> list(long actor,String module,String search,String filter,int page,int size,String userType,String from,String to) {
        String permission=switch(module){case "users"->"USERS";case "listings"->"LISTINGS";case "reports"->"REPORTS";case "admins"->"SUPER_ADMIN";case "logs"->"LOGS";default->throw bad("Unknown module");};
        auth.require(actor,permission);
        if(page<0||page>10000||size<1||size>100||search.length()>200)throw bad("Invalid pagination or search");
        var p=new org.springframework.jdbc.core.namedparam.MapSqlParameterSource().addValue("search","%"+search+"%").addValue("size",size).addValue("offset",page*size);
        String select,source,where=" WHERE 1=1 ";
        switch(module){
            case "users":
                select="u.user_id id,u.display_name name,u.email,u.mobile_no mobile,u.status,u.created_at createdAt,(SELECT COUNT(*) FROM suspension_appeals a WHERE a.user_id=u.user_id AND a.status IN ('OPEN','IN_REVIEW')) pendingAppeals,(SELECT COUNT(*) FROM properties p WHERE p.owner_user_id=u.user_id AND p.is_active=TRUE) listingCount";
                source=" FROM users u";where+=" AND u.is_active=TRUE AND (u.display_name LIKE :search OR u.email LIKE :search OR u.mobile_no LIKE :search)";
                if("PENDING_APPEAL".equals(filter))where+=" AND EXISTS (SELECT 1 FROM suspension_appeals a WHERE a.user_id=u.user_id AND a.status IN ('OPEN','IN_REVIEW'))";
                else if(!filter.isBlank()){where+=" AND u.status=:filter";p.addValue("filter",filter);}
                if("OWNER".equals(userType))where+=" AND EXISTS (SELECT 1 FROM properties p WHERE p.owner_user_id=u.user_id)";
                if("SEEKER".equals(userType))where+=" AND NOT EXISTS (SELECT 1 FROM properties p WHERE p.owner_user_id=u.user_id)";
                break;
            case "listings":
                select="p.property_id id,p.title,u.display_name ownerName,u.email ownerEmail,p.owner_user_id ownerId,p.city,p.locality,p.monthly_rent_paise monthlyRentPaise,p.category type,p.status availability,p.moderation_status moderationStatus,p.created_at createdAt,(SELECT i.property_image_id FROM property_images i WHERE i.property_id=p.property_id AND i.status='ACTIVE' ORDER BY i.sort_order LIMIT 1) imageId";
                source=" FROM properties p JOIN users u ON u.user_id=p.owner_user_id";where+=" AND p.is_active=TRUE AND (CAST(p.property_id AS CHAR) LIKE :search OR p.title LIKE :search OR p.city LIKE :search OR p.locality LIKE :search OR u.email LIKE :search)";
                if(!filter.isBlank()){where+=" AND p.moderation_status=:filter";p.addValue("filter",filter);}break;
            case "reports":
                select="f.feedback_id id,f.user_id userId,u.display_name submittedBy,u.email,f.property_id propertyId,f.category,f.message description,f.status,f.internal_remarks internalRemarks,f.resolution_reason resolutionReason,f.created_at createdAt";
                source=" FROM feedback f JOIN users u ON u.user_id=f.user_id";where+=" AND (f.message LIKE :search OR u.email LIKE :search)";
                if(!filter.isBlank()){where+=" AND f.status=:filter";p.addValue("filter",filter);}break;
            case "admins":
                select="u.user_id id,u.display_name name,u.email,u.status,u.created_at createdAt,u.last_login_at lastLogin,a.permissions,(SELECT CASE WHEN COUNT(*)>0 THEN 'SUPER_ADMIN' ELSE 'ADMIN' END FROM user_roles ur JOIN roles r ON r.role_id=ur.role_id WHERE ur.user_id=u.user_id AND ur.is_active=TRUE AND r.role_code='SUPER_ADMIN') role";
                source=" FROM users u JOIN admin_security a ON a.user_id=u.user_id";where+=" AND (u.display_name LIKE :search OR u.email LIKE :search)";break;
            default:
                select="a.audit_log_id id,a.user_id actorId,u.display_name actorName,a.event_type action,a.entity_table resource,a.entity_id resourceId,a.previous_status previousStatus,a.new_status newStatus,a.reason,a.created_at createdAt";
                source=" FROM audit_logs a LEFT JOIN users u ON u.user_id=a.user_id";
                where+=" AND (a.event_type LIKE 'ADMIN\\_%' OR a.event_type LIKE 'USER_BLOCK%' OR a.event_type LIKE 'USER_UNBLOCK%' OR a.event_type LIKE 'LISTING\\_%' OR a.event_type LIKE 'REPORT\\_%') AND (a.event_type LIKE :search OR u.email LIKE :search OR a.reason LIKE :search)";
                try {if(!from.isBlank()){where+=" AND a.created_at>=:from";p.addValue("from",java.sql.Timestamp.valueOf(LocalDate.parse(from).atStartOfDay()));}
                    if(!to.isBlank()){where+=" AND a.created_at<:to";p.addValue("to",java.sql.Timestamp.valueOf(LocalDate.parse(to).plusDays(1).atStartOfDay()));}}catch(Exception ex){throw bad("Invalid date filter");}
        }
        long total=repository.jdbc().queryForObject("SELECT COUNT(*)"+source+where,p,Long.class);
        String order=module.equals("users")||module.equals("admins")?"u.user_id":module.equals("listings")?"p.property_id":module.equals("reports")?"f.feedback_id":"a.audit_log_id";
        var items=repository.jdbc().queryForList("SELECT "+select+source+where+" ORDER BY "+order+" DESC LIMIT :size OFFSET :offset",p);
        return Map.of("items",items,"total",total,"page",page,"size",size);
    }
    @Transactional(readOnly=true)
    public Map<String,Object> detail(long actor,String module,long id) {
        var p=Map.of("id",id);var result=new HashMap<String,Object>();
        if("users".equals(module)){
            auth.require(actor,"USERS");
            var rows=repository.jdbc().queryForList("SELECT user_id id,display_name name,email,mobile_no mobile,status,block_reason blockReason,created_at createdAt,last_login_at lastLogin FROM users WHERE user_id=:id",p);
            if(rows.isEmpty())throw new ResponseStatusException(HttpStatus.NOT_FOUND);result.put("user",rows.get(0));
            result.put("appeals",repository.jdbc().queryForList("SELECT appeal_id id,message,status,response,created_at createdAt FROM suspension_appeals WHERE user_id=:id ORDER BY appeal_id DESC LIMIT 20",p));
            result.put("listings",repository.jdbc().queryForList("SELECT property_id id,title,city,locality,status,moderation_status moderationStatus FROM properties WHERE owner_user_id=:id AND is_active=TRUE",p));
        }else if("listings".equals(module)){
            auth.require(actor,"LISTINGS");
            var rows=repository.jdbc().queryForList("SELECT p.property_id id,p.title,p.description,p.city,p.locality,p.address,p.pin_code pinCode,p.contact_phone contactPhone,p.contact_consent contactConsent,p.latitude,p.longitude,p.monthly_rent_paise monthlyRentPaise,p.category type,p.status availability,p.moderation_status moderationStatus,p.moderation_reason moderationReason,u.display_name ownerName,u.email ownerEmail,u.user_id ownerId,u.status ownerStatus FROM properties p JOIN users u ON u.user_id=p.owner_user_id WHERE p.property_id=:id",p);
            if(rows.isEmpty())throw new ResponseStatusException(HttpStatus.NOT_FOUND);result.put("listing",rows.get(0));
            result.put("photos",repository.jdbc().queryForList("SELECT property_image_id id FROM property_images WHERE property_id=:id AND status='ACTIVE' ORDER BY sort_order,property_image_id",p));
            result.put("history",repository.jdbc().queryForList("SELECT h.previous_status previousStatus,h.new_status newStatus,h.reason,h.created_at createdAt,u.display_name adminName FROM listing_moderation_history h JOIN users u ON u.user_id=h.admin_user_id WHERE property_id=:id ORDER BY moderation_history_id DESC",p));
        }else throw bad("Unsupported detail module");
        return result;
    }
    @Transactional
    public void block(long actor,long id,boolean blocked,String reason) {
        auth.require(actor,"USERS");repository.lockAdministration();
        if(repository.jdbc().queryForObject("SELECT COUNT(*) FROM admin_security WHERE user_id=:id",Map.of("id",id),Integer.class)>0)throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Use Admin Management for administrative accounts");
        if(blocked&&reason.isBlank())throw bad("A blocking reason is required");
        var p=Map.of("id",id,"status",blocked?"BLOCKED":"ACTIVE","reason",reason);
        var previous=repository.jdbc().queryForList("SELECT status FROM users WHERE user_id=:id AND is_active=TRUE FOR UPDATE",p,String.class);
        if(previous.isEmpty())throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        repository.jdbc().update("UPDATE users SET status=:status,block_reason=:reason WHERE user_id=:id",p);
        repository.revoke(id);repository.audit(actor,blocked?"USER_BLOCKED":"USER_UNBLOCKED","users",id,previous.get(0),(String)p.get("status"),reason);
    }
    @Transactional
    public void deleteListing(long actor,long id,String reason){
        auth.require(actor,"LISTINGS");if(reason==null||reason.isBlank()||reason.length()>1000)throw bad("A deletion reason is required");
        var p=Map.of("id",id,"actor",actor,"reason",reason);
        var previous=repository.jdbc().queryForList("SELECT status FROM properties WHERE property_id=:id AND is_active=TRUE FOR UPDATE",p,String.class);
        if(previous.isEmpty())throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        repository.jdbc().update("UPDATE properties SET status='DELETED',is_active=FALSE,moderation_reason=:reason,updated_by_user_id=:actor WHERE property_id=:id",p);
        repository.audit(actor,"LISTING_DELETED","properties",id,previous.get(0),"DELETED",reason);
    }
    @Transactional
    public void reviewAppeal(long actor,long userId,long appealId,String status,String response){
        auth.require(actor,"USERS");
        if(!Set.of("IN_REVIEW","ACCEPTED","REJECTED").contains(status)||response==null||response.isBlank()||response.length()>1000)throw bad("Select a decision and provide a reply");
        repository.lockAdministration();
        // Use the same administration/account lock order as block().
        var p=Map.of("id",userId,"appeal",appealId,"status",status,"response",response,"actor",actor);
        if(repository.jdbc().queryForList("SELECT user_id FROM users WHERE user_id=:id FOR UPDATE",p,Long.class).isEmpty())throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        var previous=repository.jdbc().queryForList("SELECT status FROM suspension_appeals WHERE appeal_id=:appeal AND user_id=:id FOR UPDATE",p,String.class);
        if(previous.isEmpty())throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        if(!Set.of("OPEN","IN_REVIEW").contains(previous.get(0)))throw new ResponseStatusException(HttpStatus.CONFLICT,"This appeal has already been decided");
        if(status.equals("ACCEPTED"))block(actor,userId,false,response);
        repository.jdbc().update("UPDATE suspension_appeals SET status=:status,response=:response,reviewed_by=:actor WHERE appeal_id=:appeal",p);
        repository.audit(actor,"USER_APPEAL_"+status,"users",userId,previous.get(0),status,response);
    }
    @Transactional
    public void moderate(long actor,long id,String next,String expected,String reason) {
        auth.require(actor,"LISTINGS");
        if(!Set.of("APPROVED","REJECTED","UNPUBLISHED","PENDING_REVIEW").contains(next))throw bad("Invalid moderation status");
        var p=new org.springframework.jdbc.core.namedparam.MapSqlParameterSource().addValue("id",id).addValue("next",next).addValue("reason",reason).addValue("actor",actor);
        var rows=repository.jdbc().queryForList("SELECT p.moderation_status,u.status ownerStatus FROM properties p JOIN users u ON u.user_id=p.owner_user_id WHERE p.property_id=:id AND p.is_active=TRUE FOR UPDATE",p);
        if(rows.isEmpty())throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        String previous=(String)rows.get(0).get("moderation_status");
        if(!previous.equals(expected))throw new ResponseStatusException(HttpStatus.CONFLICT,"Listing changed. Refresh and try again.");
        boolean valid=switch(previous){case "PENDING_REVIEW"->Set.of("APPROVED","REJECTED").contains(next);case "APPROVED"->next.equals("UNPUBLISHED");case "REJECTED","UNPUBLISHED"->next.equals("PENDING_REVIEW");default->false;};
        if(!valid)throw bad("Invalid moderation transition");
        if((next.equals("REJECTED")||next.equals("UNPUBLISHED"))&&reason.isBlank())throw bad("Reason is required");
        if(next.equals("APPROVED")&&!"ACTIVE".equals(rows.get(0).get("ownerStatus")))throw bad("Blocked owner's listing cannot be approved");
        p.addValue("previous",previous);
        repository.jdbc().update("UPDATE properties SET moderation_status=:next,moderation_reason=:reason,updated_by_user_id=:actor WHERE property_id=:id",p);
        repository.jdbc().update("INSERT INTO listing_moderation_history(property_id,admin_user_id,previous_status,new_status,reason) VALUES (:id,:actor,:previous,:next,:reason)",p);
        repository.audit(actor,"LISTING_"+next,"properties",id,previous,next,reason);
    }
    @Transactional
    public void report(long actor,long id,String next,String remarks,String reason) {
        auth.require(actor,"REPORTS");
        if(!Set.of("OPEN","IN_REVIEW","RESOLVED","DISMISSED").contains(next))throw bad("Invalid report status");
        if(Set.of("RESOLVED","DISMISSED").contains(next)&&reason.isBlank())throw bad("Resolution reason is required");
        var p=Map.of("id",id,"next",next,"remarks",remarks,"reason",reason);
        var previous=repository.jdbc().queryForList("SELECT status FROM feedback WHERE feedback_id=:id FOR UPDATE",p,String.class);
        if(previous.isEmpty())throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        repository.jdbc().update("UPDATE feedback SET status=:next,internal_remarks=:remarks,resolution_reason=:reason WHERE feedback_id=:id",p);
        repository.audit(actor,"REPORT_"+next,"feedback",id,previous.get(0),next,reason);
    }
    @Transactional
    public String createAdmin(long actor,String name,String email,Set<String> permissions) {
        auth.require(actor,"SUPER_ADMIN");repository.lockAdministration();checkPermissions(permissions);
        if(users.findByEmail(email.toLowerCase(Locale.ROOT)).isPresent())throw bad("Email already registered. Use a separate administrator email.");
        String temporary=tokens.newRefreshToken();users.createUser(name,email.toLowerCase(Locale.ROOT),passwords.encode(temporary));
        long id=users.findByEmail(email.toLowerCase(Locale.ROOT)).orElseThrow().id();users.addTenantRole(id);
        repository.jdbc().update("INSERT INTO user_roles(user_id,role_id) SELECT :id,role_id FROM roles WHERE role_code='ADMIN'",Map.of("id",id));
        repository.jdbc().update("INSERT INTO admin_security(user_id,permissions,must_change_password) VALUES (:id,:permissions,TRUE)",Map.of("id",id,"permissions",String.join(",",new TreeSet<>(permissions))));
        repository.audit(actor,"ADMIN_CREATED","users",id,null,"ACTIVE","Administrator created; temporary password must be changed");
        return temporary;
    }
    private void checkPermissions(Set<String> permissions){if(!PERMISSIONS.containsAll(permissions))throw bad("Invalid permissions");}
    @Transactional
    public void updateAdmin(long actor,long id,String status,Set<String> permissions) {
        auth.require(actor,"SUPER_ADMIN");repository.lockAdministration();checkPermissions(permissions);
        if(repository.superAdmin(id))throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Super Admin accounts cannot be modified here");
        if(!Set.of("ACTIVE","BLOCKED").contains(status))throw bad("Invalid status");
        if(repository.jdbc().queryForObject("SELECT COUNT(*) FROM admin_security WHERE user_id=:id",Map.of("id",id),Integer.class)!=1)throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        repository.jdbc().update("UPDATE users SET status=:status WHERE user_id=:id",Map.of("id",id,"status",status));
        repository.jdbc().update("UPDATE admin_security SET permissions=:permissions WHERE user_id=:id",Map.of("id",id,"permissions",String.join(",",new TreeSet<>(permissions))));
        repository.revoke(id);repository.audit(actor,"ADMIN_PERMISSIONS_CHANGED","users",id,null,status,"Permissions: "+String.join(",",permissions));
    }
    @Transactional
    public void revokeAdmin(long actor,long id){
        auth.require(actor,"SUPER_ADMIN");repository.lockAdministration();
        if(repository.superAdmin(id))throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Use My Profile for Super Admin sessions");
        if(repository.jdbc().queryForObject("SELECT COUNT(*) FROM admin_security WHERE user_id=:id",Map.of("id",id),Integer.class)!=1)throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        repository.revoke(id);repository.audit(actor,"ADMIN_SESSIONS_REVOKED","users",id,null,null,"Super Admin revoked administrator sessions");
    }
    @Transactional
    public String resetAdmin(long actor,long id,String currentPassword,String code) {
        auth.require(actor,"SUPER_ADMIN");repository.lockAdministration();auth.verifySensitive(actor,currentPassword,code);
        if(repository.superAdmin(id))throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Use the offline recovery procedure for Super Admin");
        if(repository.jdbc().queryForObject("SELECT COUNT(*) FROM admin_security WHERE user_id=:id",Map.of("id",id),Integer.class)!=1)throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        String temporary=tokens.newRefreshToken();repository.jdbc().update("UPDATE users SET password_hash=:password WHERE user_id=:id",Map.of("id",id,"password",passwords.encode(temporary)));
        repository.jdbc().update("UPDATE admin_security SET totp_secret=NULL,totp_last_step=-1,must_change_password=TRUE WHERE user_id=:id",Map.of("id",id));
        repository.revoke(id);repository.audit(actor,"ADMIN_PASSWORD_RESET","users",id,null,null,"Password and MFA reset after Super Admin reauthentication");return temporary;
    }
    @Transactional
    public void profile(long id,String name,String mobile,String currentPassword,String code,String newPassword,boolean resetMfa) {
        if(!repository.administrative(id))throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        auth.verifySensitive(id,currentPassword,code);
        if(name.isBlank()||name.length()>100||mobile.length()>30)throw bad("Invalid profile");
        repository.jdbc().update("UPDATE users SET display_name=:name,mobile_no=:mobile WHERE user_id=:id",Map.of("id",id,"name",name,"mobile",mobile));
        if(!newPassword.isBlank()){
            if(newPassword.length()<10||newPassword.getBytes(java.nio.charset.StandardCharsets.UTF_8).length>72)throw bad("Password must be 10 characters to 72 bytes");
            repository.jdbc().update("UPDATE users SET password_hash=:password WHERE user_id=:id",Map.of("id",id,"password",passwords.encode(newPassword)));
            repository.jdbc().update("UPDATE admin_security SET must_change_password=FALSE WHERE user_id=:id",Map.of("id",id));
        }
        if(resetMfa)repository.jdbc().update("UPDATE admin_security SET totp_secret=NULL,totp_last_step=-1 WHERE user_id=:id",Map.of("id",id));
        repository.revoke(id);repository.audit(id,"ADMIN_PROFILE_UPDATED","users",id,null,null,"Profile updated after password and TOTP verification");
    }
}
