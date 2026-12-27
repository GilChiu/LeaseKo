import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { StorageConfig } from '../../common/config/storage.config';
import { STORAGE_SERVICE, StorageService } from './application/storage.service';
import { LocalDiskStorageService } from './infrastructure/local-disk-storage.service';
import { S3StorageService } from './infrastructure/s3-storage.service';

/**
 * Global storage module — provides the STORAGE_SERVICE port so any module can
 * inject it without an explicit import (mirrors the global PrismaService).
 * STORAGE_DRIVER selects the backend: "local" (disk) or "s3".
 */
@Global()
@Module({
  providers: [
    {
      provide: STORAGE_SERVICE,
      inject: [ConfigService],
      useFactory: (config: ConfigService): StorageService => {
        const storage = config.getOrThrow<StorageConfig>('storage');
        return storage.driver === 's3'
          ? S3StorageService.fromConfig(storage)
          : new LocalDiskStorageService(config);
      },
    },
  ],
  exports: [STORAGE_SERVICE],
})
export class StorageModule {}
