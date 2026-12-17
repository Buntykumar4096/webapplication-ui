package com.roomkhojo.location.service;

import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;

import com.fasterxml.jackson.databind.JsonNode;
import com.roomkhojo.location.dto.response.AddressResponse;

@Service
public class LocationService {

    private final RestClient client;
    private final Map<String, CachedAddress> cache = new LinkedHashMap<>();
    private long lastRequestNanos;
    private final Map<String,CachedPlaces> placesCache=new LinkedHashMap<>();
    private record CachedPlaces(java.util.List<com.roomkhojo.location.dto.response.PlaceResponse> places,Instant expiresAt){}

    @org.springframework.beans.factory.annotation.Autowired
    public LocationService(RestClient.Builder builder,
            @Value("${app.geocoding-url:https://nominatim.openstreetmap.org}") String baseUrl) {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(5));
        factory.setReadTimeout(Duration.ofSeconds(8));
        client = builder.baseUrl(baseUrl).requestFactory(factory)
                .defaultHeader("User-Agent", "RoomKhojo/0.1 (owner-requested room address lookup)").build();
    }

    LocationService(RestClient client) { this.client=client; }

    // Shared limit and bounded cache for the single local API instance.
    public synchronized AddressResponse reverse(double lat, double lon) {
        if (!Double.isFinite(lat) || !Double.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid coordinates");
        }
        String key = String.format(Locale.ROOT, "%.5f,%.5f", lat, lon);
        CachedAddress cached = cache.get(key);
        if (cached != null && cached.expiresAt().isAfter(Instant.now())) {
            return cached.address();
        }
        long now = System.nanoTime();
        if (lastRequestNanos != 0 && now - lastRequestNanos < 1_000_000_000L) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Please retry address lookup shortly");
        }
        lastRequestNanos = now;
        try {
            JsonNode body = client.get().uri(uri -> uri.path("/reverse")
                    .queryParam("format", "jsonv2").queryParam("addressdetails", 1)
                    .queryParam("accept-language", "en").queryParam("lat", lat).queryParam("lon", lon)
                    .build()).retrieve().body(JsonNode.class);
            AddressResponse address = parse(body);
            if (cache.size() >= 500) {
                cache.remove(cache.keySet().iterator().next());
            }
            cache.put(key, new CachedAddress(address, Instant.now().plusSeconds(86400)));
            return address;
        } catch (RestClientException ex) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Address lookup unavailable", ex);
        }
    }

    public synchronized java.util.List<com.roomkhojo.location.dto.response.PlaceResponse> search(String query) {
        String text=query==null?"":query.trim();
        if(text.length()<2||text.length()>200)throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Enter an address between 2 and 200 characters");
        String key=text.toLowerCase(Locale.ROOT);var cached=placesCache.get(key);
        if(cached!=null&&cached.expiresAt().isAfter(Instant.now()))return cached.places();
        long now=System.nanoTime();
        if(lastRequestNanos!=0&&now-lastRequestNanos<1_000_000_000L)throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,"Please retry address lookup shortly");
        lastRequestNanos=now;
        try {
            JsonNode body=client.get().uri(uri->uri.path("/search").queryParam("q",text).queryParam("format","jsonv2").queryParam("limit",5).queryParam("accept-language","en").build()).retrieve().body(JsonNode.class);
            var places=new java.util.ArrayList<com.roomkhojo.location.dto.response.PlaceResponse>();
            if(body!=null&&body.isArray())for(JsonNode item:body){
                try{double lat=Double.parseDouble(item.path("lat").asText()),lon=Double.parseDouble(item.path("lon").asText());
                    String label=item.path("display_name").asText("");
                    if(Double.isFinite(lat)&&Double.isFinite(lon)&&lat>=-90&&lat<=90&&lon>=-180&&lon<=180&&!label.isBlank())places.add(new com.roomkhojo.location.dto.response.PlaceResponse(lat,lon,label.substring(0,Math.min(500,label.length()))));
                }catch(NumberFormatException ignored){}
            }
            var result=java.util.List.copyOf(places);
            if(placesCache.size()>=500)placesCache.remove(placesCache.keySet().iterator().next());
            placesCache.put(key,new CachedPlaces(result,Instant.now().plusSeconds(86400)));return result;
        }catch(RestClientException ex){throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,"Address search unavailable. You can still choose a point on the map.",ex);}
    }

    static AddressResponse parse(JsonNode body) {
        JsonNode address = body == null ? null : body.get("address");
        if (address == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Address not found");
        }
        String city = first(address, "city", "town", "municipality", "state_district", "county", "village");
        String locality = first(address, "suburb", "neighbourhood", "quarter", "village", "hamlet", "road", "city_district", "town", "city");
        if (city.isBlank() || locality.isBlank()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Address incomplete");
        }
        String pinCode = address.path("postcode").asText("");
        java.util.Set<String> terms = new java.util.LinkedHashSet<>();
        for (String key : new String[] {"city", "town", "municipality", "state_district", "county",
                "suburb", "neighbourhood", "quarter", "village", "hamlet", "road", "city_district", "postcode"}) {
            String value = address.path(key).asText("").trim();
            if (!value.isBlank()) terms.add(value);
        }
        return new AddressResponse(city, locality, body.path("display_name").asText(),
                pinCode.matches("[1-9][0-9]{5}") ? pinCode : "", String.join(",", terms));
    }

    private static String first(JsonNode address, String... keys) {
        for (String key : keys) {
            String value = address.path(key).asText("").trim();
            if (!value.isBlank()) {
                return value.length() > 100 ? value.substring(0, 100) : value;
            }
        }
        return "";
    }

    private record CachedAddress(AddressResponse address, Instant expiresAt) {
    }
}
