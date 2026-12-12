package com.roomkhojo.common.storage;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.nio.file.Files;
import java.nio.file.Path;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

class FileStorageTest {

    @TempDir
    Path directory;

    @Test
    void storesAndReadsFilesAndRejectsTraversal() throws Exception {
        FileStorage storage = new FileStorage(directory.toString());
        byte[] photo = {1, 2, 3};
        String key = storage.store(photo);

        assertArrayEquals(photo, storage.read(key));
        assertThrows(IllegalArgumentException.class, () -> storage.read("../secret"));
    }

    @Test
    void removesFilesWhenTransactionRollsBack() throws Exception {
        FileStorage storage = new FileStorage(directory.toString());
        TransactionSynchronizationManager.initSynchronization();
        try {
            String key = storage.store(new byte[] {1});
            for (TransactionSynchronization synchronization : TransactionSynchronizationManager.getSynchronizations()) {
                synchronization.afterCompletion(TransactionSynchronization.STATUS_ROLLED_BACK);
            }
            assertFalse(Files.exists(directory.resolve(key)));
        } finally {
            TransactionSynchronizationManager.clearSynchronization();
        }
    }
}
