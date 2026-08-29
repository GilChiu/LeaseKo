import { Global, Module } from '@nestjs/common';
import { STORAGE_SERVICE } from './application/storage.service';
import { LocalDiskStorageService } from './infrastructure/local-disk-storage.service';

/**
 * Global storage module — provides the STORAGE_SERVICE port so any module can
 * inject it without an explicit import (mirrors the global PrismaService).
 */
@Global()
@Module({
  providers: [
    {
      provide: STORAGE_SERVICE,
      useClass: LocalDiskStorageService,
    },
  ],
  exports: [STORAGE_SERVICE],
})
export class StorageModule {}
