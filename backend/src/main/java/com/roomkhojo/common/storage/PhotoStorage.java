package com.roomkhojo.common.storage;

import java.io.IOException;

public interface PhotoStorage {
    String store(byte[] data) throws IOException;
    byte[] read(String key) throws IOException;
}
