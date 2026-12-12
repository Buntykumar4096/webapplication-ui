package com.roomkhojo.property.service;

import java.io.IOException;
import java.util.List;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

import com.roomkhojo.common.storage.PhotoStorage;
import com.roomkhojo.property.repository.LegacyImageRepository;

/** Copies legacy database blobs before clearing them; failure stops startup for a safe retry. */
@Component
public class LegacyImageMigration implements ApplicationRunner {

    private final LegacyImageRepository repository;
    private final PhotoStorage files;
    private final TransactionTemplate transactions;

    public LegacyImageMigration(LegacyImageRepository repository, PhotoStorage files, TransactionTemplate transactions) {
        this.repository = repository;
        this.files = files;
        this.transactions = transactions;
    }

    @Override
    public void run(ApplicationArguments arguments) {
        for (Long id : repository.findPendingIds()) {
            transactions.executeWithoutResult(status -> {
                List<byte[]> blobs = repository.lockImage(id);
                if (blobs.isEmpty() || blobs.get(0) == null) {
                    return;
                }
                try {
                    repository.markMigrated(id, files.store(blobs.get(0)));
                } catch (IOException ex) {
                    throw new IllegalStateException("Failed to migrate stored image " + id, ex);
                }
            });
        }
    }
}
