package com.roomkhojo.property.dto;
import java.util.*;
public final class PropertyBadges {
 private PropertyBadges(){} public static final List<String> OPTIONS=List.of("Girls Only","Boys Only","Family Only","Bachelors Only");
 private static boolean allowed(String v){return v!=null&&(OPTIONS.contains(v)||(v.startsWith("Other: ")&&v.length()>7&&v.length()<=67&&!v.matches("(?s).*[|\\r\\n\\p{Cntrl}].*")));}
 public static boolean valid(List<String> badges){return badges!=null&&badges.size()<=5&&badges.stream().allMatch(PropertyBadges::allowed)&&badges.stream().distinct().count()==badges.size()&&badges.stream().filter(v->v.startsWith("Other: ")).count()<=1;}
 public static String encode(List<String> badges){return String.join("|",badges);}
 public static List<String> decode(String value){return value==null||value.isBlank()?List.of():Arrays.stream(value.split("\\|")).map(v->v.equals("Bachelors Allowed")?"Bachelors Only":v).filter(PropertyBadges::allowed).distinct().limit(5).toList();}
}
