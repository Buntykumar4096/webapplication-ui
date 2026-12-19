package com.roomkhojo.auth.service;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
@Service
public class AuthLimits {
 private final NamedParameterJdbcTemplate jdbc; private final TransactionTemplate tx; private final TokenService tokens;
 public AuthLimits(NamedParameterJdbcTemplate jdbc, TransactionTemplate tx, TokenService tokens){this.jdbc=jdbc;this.tx=tx;this.tokens=tokens;}
 public void check(String bucket,int maximum,int seconds){
  boolean allowed=Boolean.TRUE.equals(tx.execute(status->{var p=Map.of("key",tokens.hash("auth-limit:"+bucket),"seconds",seconds);
   jdbc.update("INSERT IGNORE INTO auth_rate_limits VALUES (:key,CURRENT_TIMESTAMP(6),0)",p);
   jdbc.queryForList("SELECT bucket_hash FROM auth_rate_limits WHERE bucket_hash=:key FOR UPDATE",p);
   jdbc.update("UPDATE auth_rate_limits SET attempts=0,window_start=CURRENT_TIMESTAMP(6) WHERE bucket_hash=:key AND window_start<TIMESTAMPADD(SECOND,-:seconds,CURRENT_TIMESTAMP(6))",p);
   int count=jdbc.queryForObject("SELECT attempts FROM auth_rate_limits WHERE bucket_hash=:key",p,Integer.class);
   if(count>=maximum)return false;
   jdbc.update("UPDATE auth_rate_limits SET attempts=attempts+1 WHERE bucket_hash=:key",p);return true;
  }));
  if(!allowed)throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,"Too many attempts. Please try again later.");
 }
 public void request(String purpose,String email,String ip){check(purpose+":ip:"+ip,30,900);check(purpose+":email:"+email,5,900);check("otp-cooldown:"+purpose+":"+email,1,60);}
}
