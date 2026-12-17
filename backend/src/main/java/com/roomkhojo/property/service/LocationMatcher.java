package com.roomkhojo.property.service;

import java.text.Normalizer;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/** Deterministic, Unicode-aware address matching; no external service or spelling API. */
public final class LocationMatcher {
    private static final Set<String> IGNORED = Set.of("near", "nearby", "opposite", "opp", "beside", "the", "at", "in", "india", "road", "rd", "street", "district", "state");
    private final List<String> terms;

    public LocationMatcher(String query) {
        terms = Arrays.stream(normalize(query).split(" +"))
                .filter(word -> word.length() >= 2 && !IGNORED.contains(word)).distinct().limit(20).toList();
    }

    public int score(String city, String locality, String address, String pinCode) {
        if (terms.isEmpty()) return 0;
        String text = normalize(String.join(" ", value(city), value(locality), value(address), value(pinCode)));
        List<String> words = Arrays.asList(text.split(" +"));
        double total = 0;
        int matched = 0;
        for (String term : terms) {
            double best = 0;
            for (String word : words) best = Math.max(best, similarity(term, word));
            if (best > 0) { matched++; total += best; }
        }
        if (matched == 0) return 0;
        // Coverage first, then spelling quality: complete matches precede partial ones.
        return (int) Math.round(1000 * (0.6 * matched / terms.size() + 0.4 * total / terms.size()));
    }

    private static String value(String text) { return text == null ? "" : text; }
    static String normalize(String text) {
        return Normalizer.normalize(value(text), Normalizer.Form.NFKC).toLowerCase(Locale.ROOT)
                .replaceAll("[^\\p{L}\\p{M}\\p{N}]+", " ").trim();
    }
    private static double similarity(String query, String word) {
        if (query.equals(word)) return 1;
        boolean numeric = query.chars().allMatch(Character::isDigit);
        if (word.startsWith(query)) return numeric ? (query.length() >= 3 ? 0.9 : 0) : 0.9;
        if (!numeric && query.length() >= 3 && word.contains(query)) return 0.82;
        // Do not fuzzy-match PIN numbers, short initials or Hindi combining sequences.
        if (numeric || query.length() < 4 || !query.matches("[a-z]+") || !word.matches("[a-z]+")) return 0;
        int allowed = query.length() <= 5 ? 1 : 2;
        if (Math.abs(query.length() - word.length()) > allowed) return 0;
        int distance = distance(query, word);
        double similarity = 1.0 - (double) distance / Math.max(query.length(), word.length());
        return distance <= allowed && similarity >= 0.7 ? similarity : 0;
    }

    // Optimal string alignment distance also handles swapped adjacent letters (Patna / Patan).
    private static int distance(String a, String b) {
        int[][] d = new int[a.length()+1][b.length()+1];
        for (int i=0;i<=a.length();i++) d[i][0]=i;
        for (int j=0;j<=b.length();j++) d[0][j]=j;
        for (int i=1;i<=a.length();i++) for (int j=1;j<=b.length();j++) {
            d[i][j]=Math.min(Math.min(d[i-1][j]+1,d[i][j-1]+1),d[i-1][j-1]+(a.charAt(i-1)==b.charAt(j-1)?0:1));
            if(i>1&&j>1&&a.charAt(i-1)==b.charAt(j-2)&&a.charAt(i-2)==b.charAt(j-1)) d[i][j]=Math.min(d[i][j],d[i-2][j-2]+1);
        }
        return d[a.length()][b.length()];
    }
}
