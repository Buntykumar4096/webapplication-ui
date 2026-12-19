package com.roomkhojo.communication.service;
import java.util.*;import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Component;
@Component public class CommunicationPresence {
 public record View(long user,long conversation,long touched){}
 private final Map<String,View> sessions=new ConcurrentHashMap<>();
 public void touch(String session,long user,long conversation){sessions.put(session,new View(user,conversation,System.currentTimeMillis()));}
 public void remove(String session){sessions.remove(session);}
 public boolean online(long user){return sessions.values().stream().anyMatch(v->v.user()==user&&System.currentTimeMillis()-v.touched()<70000);}
 public boolean viewing(long user,long conversation){return sessions.values().stream().anyMatch(v->v.user()==user&&v.conversation()==conversation&&System.currentTimeMillis()-v.touched()<70000);}
}
