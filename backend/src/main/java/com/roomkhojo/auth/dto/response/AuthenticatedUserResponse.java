package com.roomkhojo.auth.dto.response;
import java.util.List;
public record AuthenticatedUserResponse(long id,String name,String email,List<String> roles,boolean emailVerified,String mobile,boolean mobileVerified,boolean passwordLogin,boolean googleLinked,boolean profileComplete){
 public AuthenticatedUserResponse(long id,String name,String email,List<String> roles){this(id,name,email,roles,false,null,false,true,false,true);}
}
