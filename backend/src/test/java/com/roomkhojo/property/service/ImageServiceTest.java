package com.roomkhojo.property.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.util.List;

import javax.imageio.ImageIO;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.web.server.ResponseStatusException;

class ImageServiceTest {

    private final ImageService service = new ImageService();

    @Test
    void acceptsValidPngAndReencodesAsJpeg() throws Exception {
        var bytes = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(2, 2, BufferedImage.TYPE_INT_RGB), "png", bytes);
        var file = new MockMultipartFile("images", "room.png", "image/png", bytes.toByteArray());

        byte[] result = service.sanitize(List.of(file)).get(0);

        assertEquals((byte) 0xff, result[0]);
        assertEquals((byte) 0xd8, result[1]);
    }

    @Test
    void rejectsFakeImage() {
        var file = new MockMultipartFile("images", "room.jpg", "image/jpeg", new byte[] {1, 2, 3});

        assertThrows(ResponseStatusException.class, () -> service.sanitize(List.of(file)));
    }

    @Test
    void requiresPhoto() {
        assertThrows(ResponseStatusException.class, () -> service.sanitize(List.of()));
    }
}
