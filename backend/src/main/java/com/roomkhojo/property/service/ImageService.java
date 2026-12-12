package com.roomkhojo.property.service;

import java.awt.Color;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.ImageWriteParam;
import javax.imageio.IIOImage;
import javax.imageio.stream.ImageInputStream;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

@Service
public class ImageService {
    static final int MAX_STORED_BYTES = 150000;
    private static final int MAX_EDGE = 1600;

    public List<byte[]> sanitize(List<MultipartFile> files) {
        if (files == null || files.isEmpty() || files.size() > 8) {
            throw bad("Provide between 1 and 8 photos");
        }
        List<byte[]> images = new ArrayList<>();
        for (MultipartFile file : files) {
            if (file.isEmpty() || file.getSize() > 5 * 1024 * 1024) {
                throw bad("Each photo must be at most 5 MB");
            }
            images.add(sanitizePhoto(file));
        }
        return images;
    }

    private byte[] sanitizePhoto(MultipartFile file) {
        try (ImageInputStream input = ImageIO.createImageInputStream(new ByteArrayInputStream(file.getBytes()))) {
            var readers = ImageIO.getImageReaders(input);
            if (!readers.hasNext()) {
                throw bad("Invalid photo");
            }
            ImageReader reader = readers.next();
            try {
                String format = reader.getFormatName().toLowerCase(Locale.ROOT);
                if (!format.equals("jpeg") && !format.equals("png")) {
                    throw bad("Only JPEG and PNG photos are supported");
                }
                reader.setInput(input, true, true);
                int width = reader.getWidth(0);
                int height = reader.getHeight(0);
                if (width < 1 || height < 1 || (long) width * height > 24000000) {
                    throw bad("Photo dimensions are too large");
                }
                var readParameters = reader.getDefaultReadParam();
                int sample = Math.max(1, Math.max(width, height) / MAX_EDGE);
                readParameters.setSourceSubsampling(sample, sample, 0, 0);
                BufferedImage source = reader.read(0, readParameters);
                try {
                    return compress(source);
                } finally {
                    source.flush();
                }
            } finally {
                reader.dispose();
            }
        } catch (IOException ex) {
            throw bad("Unable to read photo");
        }
    }

    private byte[] compress(BufferedImage source) throws IOException {
        double scale = Math.min(1.0, (double) MAX_EDGE / Math.max(source.getWidth(), source.getHeight()));
        int width = Math.max(1, (int) Math.round(source.getWidth() * scale));
        int height = Math.max(1, (int) Math.round(source.getHeight() * scale));
        while (true) {
            BufferedImage resized = new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB);
            var graphics = resized.createGraphics();
            try {
                graphics.setColor(Color.WHITE);
                graphics.fillRect(0, 0, width, height);
                graphics.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
                graphics.drawImage(source, 0, 0, width, height, null);
            } finally {
                graphics.dispose();
            }
            try {
                for (float quality : new float[] {0.85f, 0.70f, 0.55f, 0.40f}) {
                    byte[] result = jpeg(resized, quality);
                    if (result.length < MAX_STORED_BYTES) return result;
                }
            } finally {
                resized.flush();
            }
            if (width == 1 && height == 1) throw new IOException("Unable to compress photo");
            width = Math.max(1, (int) (width * 0.75));
            height = Math.max(1, (int) (height * 0.75));
        }
    }

    private byte[] jpeg(BufferedImage image, float quality) throws IOException {
        var writer = ImageIO.getImageWritersByFormatName("jpeg").next();
        var bytes = new ByteArrayOutputStream();
        try (var output = ImageIO.createImageOutputStream(bytes)) {
            writer.setOutput(output);
            var parameters = writer.getDefaultWriteParam();
            parameters.setCompressionMode(ImageWriteParam.MODE_EXPLICIT);
            parameters.setCompressionQuality(quality);
            writer.write(null, new IIOImage(image, null, null), parameters);
            output.flush();
            return bytes.toByteArray();
        } finally {
            writer.dispose();
        }
    }

    private ResponseStatusException bad(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}
