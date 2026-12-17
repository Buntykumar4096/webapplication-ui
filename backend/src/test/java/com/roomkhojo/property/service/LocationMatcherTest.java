package com.roomkhojo.property.service;

import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class LocationMatcherTest {
    private int match(String query) { return new LocationMatcher(query).score("Patna", "Rajendra Nagar", "Near Gandhi Maidan, Bihar", "800004"); }
    @Test void partialWordsTyposAndLandmarksMatch() {
        for(String query:new String[]{"Pat", "pa", "patnaa", "ptna", "Patan", "PANTA", "rajendr", "Rajndra Nagr", "Gandi Maidan", "Bihar", "Bihra", "800"}) assertTrue(match(query)>0,query);
        assertTrue(match("Patna Rajendra Nagar")>match("Patna Unknownplace"));
        assertTrue(match("Patna")>match("Patnaa"));
        assertEquals(0,match("Bangalore"));assertEquals(0,match("800005"));assertEquals(0,match("%_!"));
    }
    @Test void unicodeAndPunctuationArePreserved() {
        assertTrue(new LocationMatcher("पटना").score("पटना","राजेंद्र नगर",null,null)>0);
        assertTrue(match("  PATNA,  Rajendra-Nagar ")>0);
        assertEquals(0,new LocationMatcher("near India").score("Patna","Rajendra Nagar",null,null));
    }
}
