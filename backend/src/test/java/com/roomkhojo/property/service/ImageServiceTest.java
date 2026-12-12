package com.roomkhojo.property.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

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
    void compressesDetailedPhotosBelow150DecimalKilobytes() throws Exception {
        var image = new BufferedImage(1600, 900, BufferedImage.TYPE_INT_RGB);
        var random = new java.util.Random(42);
        for (int y = 0; y < image.getHeight(); y++) {
            for (int x = 0; x < image.getWidth(); x++) image.setRGB(x, y, random.nextInt(0x1000000));
        }
        var original = new ByteArrayOutputStream();
        ImageIO.write(image, "png", original);
        byte[] result = service.sanitize(List.of(new MockMultipartFile("images", "noise.png", "image/png", original.toByteArray()))).get(0);
        assertTrue(result.length < 150000);
        var decoded = ImageIO.read(new java.io.ByteArrayInputStream(result));
        assertTrue(decoded.getWidth() <= 1600 && decoded.getHeight() <= 900);
        assertEquals(16.0 / 9, (double) decoded.getWidth() / decoded.getHeight(), 0.01);
    }

    @Test
    void smallTransparentPhotoIsNotUpscaledAndUsesWhiteBackground() throws Exception {
        var original = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(10, 8, BufferedImage.TYPE_INT_ARGB), "png", original);
        byte[] result = service.sanitize(List.of(new MockMultipartFile("images", "small.png", "image/png", original.toByteArray()))).get(0);
        var decoded = ImageIO.read(new java.io.ByteArrayInputStream(result));
        assertEquals(10, decoded.getWidth());
        assertEquals(8, decoded.getHeight());
        assertTrue((decoded.getRGB(0, 0) & 0xffffff) >= 0xfafafa);
        assertTrue(result.length < 150000);
    }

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
