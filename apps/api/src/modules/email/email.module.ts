import { Global, Module } from '@nestjs/common';
import { EMAIL_SERVICE } from './application/email.service';
import { LogEmailService } from './infrastructure/log-email.service';

/**
 * Global email module — provides the EMAIL_SERVICE port so any module can inject
 * it without an explicit import (mirrors the global PrismaService/StorageService).
 */
@Global()
@Module({
  providers: [
    {
      provide: EMAIL_SERVICE,
      useClass: LogEmailService,
    },
  ],
  exports: [EMAIL_SERVICE],
})
export class EmailModule {}
