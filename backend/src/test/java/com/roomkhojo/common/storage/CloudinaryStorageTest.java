package com.roomkhojo.common.storage;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.*;

import java.io.IOException;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.HexFormat;
import java.util.TreeMap;
import java.util.stream.Collectors;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.mock.http.client.MockClientHttpRequest;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.client.RestClient;

class CloudinaryStorageTest {
    @Test
    void signsUploadLoadsPhotoAndCleansUpOnRollback() throws Exception {
        var builder = RestClient.builder();
        var server = MockRestServiceServer.bindTo(builder).build();
        var storage = new CloudinaryStorage("test-cloud", "test-key", "test-secret", builder);
        String[] uploaded = new String[1];
        server.expect(requestTo("https://api.cloudinary.com/v1_1/test-cloud/image/upload"))
                .andExpect(method(HttpMethod.POST)).andRespond(request -> {
                    var form = new TreeMap<String, String>();
                    Arrays.stream(((MockClientHttpRequest) request).getBodyAsString().split("&"))
                            .map(pair -> pair.split("=", 2)).forEach(pair -> form.put(pair[0],
                                    URLDecoder.decode(pair[1], StandardCharsets.UTF_8)));
                    assertEquals("test-key", form.remove("api_key"));
                    assertEquals("data:image/jpeg;base64,AQID", form.remove("file"));
                    assertEquals("roomkhojo", form.get("asset_folder"));
                    String signature = form.remove("signature");
                    String input = form.entrySet().stream().map(e -> e.getKey() + "=" + e.getValue())
                            .collect(Collectors.joining("&")) + "test-secret";
                    try {
                        assertEquals(HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                                .digest(input.getBytes(StandardCharsets.UTF_8))), signature);
                    } catch (java.security.NoSuchAlgorithmException ex) { throw new AssertionError(ex); }
                    uploaded[0] = "https://res.cloudinary.com/test-cloud/image/upload/v123/"
                            + form.get("public_id") + ".jpg";
                    return withSuccess("{\"public_id\":\"" + form.get("public_id")
                            + "\",\"secure_url\":\"" + uploaded[0] + "\"}", MediaType.APPLICATION_JSON)
                            .createResponse(request);
                });
        server.expect(method(HttpMethod.GET)).andRespond(withSuccess(new byte[] {1, 2, 3}, MediaType.IMAGE_JPEG));
        server.expect(requestTo("https://api.cloudinary.com/v1_1/test-cloud/image/destroy"))
                .andExpect(method(HttpMethod.POST)).andRespond(withSuccess("{}", MediaType.APPLICATION_JSON));
        TransactionSynchronizationManager.initSynchronization();
        try {
            String url = storage.store(new byte[] {1, 2, 3});
            assertEquals(uploaded[0], url);
            assertArrayEquals(new byte[] {1, 2, 3}, storage.read(url));
            for (var synchronization : TransactionSynchronizationManager.getSynchronizations()) {
                synchronization.afterCompletion(TransactionSynchronization.STATUS_ROLLED_BACK);
            }
        } finally { TransactionSynchronizationManager.clearSynchronization(); }
        server.verify();
    }

    @Test
    void rejectsForeignUrlsAndSanitizesProviderErrors() {
        var builder = RestClient.builder();
        var server = MockRestServiceServer.bindTo(builder).build();
        var storage = new CloudinaryStorage("test-cloud", "test-key", "test-secret", builder);
        assertThrows(IllegalArgumentException.class, () -> storage.read("http://127.0.0.1/secret"));
        assertThrows(IllegalArgumentException.class, () -> storage.read(
                "https://res.cloudinary.com/other/image/upload/v1/roomkhojo/test.jpg"));
        server.expect(method(HttpMethod.POST)).andRespond(withBadRequest().body("test-secret"));
        IOException failure = assertThrows(IOException.class, () -> storage.store(new byte[] {1}));
        assertFalse(failure.toString().contains("test-secret"));
        assertNull(failure.getCause());
        server.verify();
    }
}
