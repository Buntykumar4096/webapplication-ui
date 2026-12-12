package com.roomkhojo.common.storage;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Map;
import java.util.TreeMap;
import java.util.UUID;
import java.util.stream.Collectors;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

@Service
@ConditionalOnProperty(name = "app.photo-storage", havingValue = "cloudinary")
public class CloudinaryStorage implements PhotoStorage {
    private final String cloudName;
    private final String apiKey;
    private final String apiSecret;
    private final RestClient client;

    @org.springframework.beans.factory.annotation.Autowired
    public CloudinaryStorage(@Value("${app.cloudinary.cloud-name}") String cloudName,
            @Value("${app.cloudinary.api-key}") String apiKey,
            @Value("${app.cloudinary.api-secret}") String apiSecret) {
        this(cloudName, apiKey, apiSecret, builder());
    }

    CloudinaryStorage(String cloudName, String apiKey, String apiSecret, RestClient.Builder builder) {
        if (cloudName == null || !cloudName.matches("[a-zA-Z0-9_-]+")
                || apiKey == null || apiKey.isBlank() || apiSecret == null || apiSecret.isBlank()) {
            throw new IllegalArgumentException("Cloudinary credentials are required");
        }
        this.cloudName = cloudName;
        this.apiKey = apiKey;
        this.apiSecret = apiSecret;
        this.client = builder.build();
    }

    private static RestClient.Builder builder() {
        var factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(5000);
        factory.setReadTimeout(30000);
        return RestClient.builder().requestFactory(factory);
    }

    @Override
    public String store(byte[] data) throws IOException {
        String publicId = "roomkhojo/" + UUID.randomUUID();
        var parameters = new TreeMap<String, String>();
        parameters.put("asset_folder", "roomkhojo");
        parameters.put("public_id", publicId);
        parameters.put("overwrite", "false");
        parameters.put("timestamp", Long.toString(Instant.now().getEpochSecond()));
        var form = signed(parameters);
        form.add("file", "data:image/jpeg;base64," + Base64.getEncoder().encodeToString(data));
        try {
            Map<?, ?> response = client.post().uri(endpoint("upload"))
                    .contentType(MediaType.APPLICATION_FORM_URLENCODED).body(form)
                    .retrieve().body(Map.class);
            if (response == null || !publicId.equals(response.get("public_id"))
                    || !(response.get("secure_url") instanceof String url) || !validUrl(url)) {
                throw new IOException("Invalid photo storage response");
            }
            if (TransactionSynchronizationManager.isSynchronizationActive()) {
                TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                    @Override
                    public void afterCompletion(int status) {
                        if (status != STATUS_COMMITTED) {
                            try {
                                destroy(publicId);
                            } catch (IOException ex) {
                                org.slf4j.LoggerFactory.getLogger(CloudinaryStorage.class)
                                        .warn("Failed to remove rolled back Cloudinary photo {}", publicId);
                            }
                        }
                    }
                });
            }
            return url;
        } catch (RestClientException ex) {
            // Provider responses can contain credentials or request data: do not expose them.
            throw new IOException("Cloud photo upload failed");
        }
    }

    @Override
    public byte[] read(String key) throws IOException {
        if (!validUrl(key)) {
            throw new IllegalArgumentException("Invalid cloud photo URL");
        }
        try {
            byte[] data = client.get().uri(key).retrieve().body(byte[].class);
            if (data == null) {
                throw new IOException("Cloud photo is empty");
            }
            return data;
        } catch (RestClientException ex) {
            throw new IOException("Cloud photo could not be loaded");
        }
    }

    private boolean validUrl(String url) {
        return url != null && url.matches("https://res\\.cloudinary\\.com/" + cloudName
                + "/image/upload/v[0-9]+/roomkhojo/[0-9a-f-]{36}\\.jpg");
    }

    private String endpoint(String action) {
        return "https://api.cloudinary.com/v1_1/" + cloudName + "/image/" + action;
    }

    private void destroy(String publicId) throws IOException {
        var parameters = new TreeMap<String, String>();
        parameters.put("public_id", publicId);
        parameters.put("invalidate", "true");
        parameters.put("timestamp", Long.toString(Instant.now().getEpochSecond()));
        try {
            client.post().uri(endpoint("destroy")).contentType(MediaType.APPLICATION_FORM_URLENCODED)
                    .body(signed(parameters)).retrieve().toBodilessEntity();
        } catch (RestClientException ex) {
            throw new IOException("Cloud photo cleanup failed");
        }
    }

    private LinkedMultiValueMap<String, String> signed(TreeMap<String, String> parameters) {
        var form = new LinkedMultiValueMap<String, String>();
        parameters.forEach(form::add);
        String input = parameters.entrySet().stream().map(entry -> entry.getKey() + "=" + entry.getValue())
                .collect(Collectors.joining("&")) + apiSecret;
        try {
            form.add("signature", HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                    .digest(input.getBytes(StandardCharsets.UTF_8))));
        } catch (java.security.NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 unavailable", ex);
        }
        form.add("api_key", apiKey);
        return form;
    }
}
