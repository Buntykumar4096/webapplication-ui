package com.roomkhojo.property.dto;

import java.util.Arrays;
import java.util.List;

public final class PropertyBadges {
    private PropertyBadges() {}
    public static final List<String> OPTIONS = List.of("Girls Only", "Boys Only", "Family Only", "Bachelors Allowed", "Students Allowed", "Working Professionals", "Couples Allowed", "Open to All", "No Brokerage", "Negotiable", "No Deposit", "Food Included", "Pet Friendly", "Electricity Charges Extra");
    public static boolean valid(List<String> badges) {
        return badges != null && badges.size() <= OPTIONS.size() && badges.stream().allMatch(badge -> badge != null && OPTIONS.contains(badge))
                && badges.stream().distinct().count() == badges.size();
    }
    public static String encode(List<String> badges) { return String.join("|", badges); }
    public static List<String> decode(String value) {
        return value == null || value.isBlank() ? List.of() : Arrays.stream(value.split("\\|")).filter(OPTIONS::contains).distinct().toList();
    }
}
