import { Module } from '@nestjs/common';
import { LeasesModule } from '../leases/leases.module';
import { DOCUMENT_REPOSITORY } from './application/repositories/document.repository';
import { PrismaDocumentRepository } from './infrastructure/repositories/prisma-document.repository';
import { UploadDocumentUseCase } from './application/use-cases/upload-document.use-case';
import { ListDocumentsUseCase } from './application/use-cases/list-documents.use-case';
import { DownloadDocumentUseCase } from './application/use-cases/download-document.use-case';
import { DeleteDocumentUseCase } from './application/use-cases/delete-document.use-case';
import { DocumentsController } from './presentation/documents.controller';

@Module({
  imports: [LeasesModule],
  controllers: [DocumentsController],
  providers: [
    {
      provide: DOCUMENT_REPOSITORY,
      useClass: PrismaDocumentRepository,
    },
    UploadDocumentUseCase,
    ListDocumentsUseCase,
    DownloadDocumentUseCase,
    DeleteDocumentUseCase,
  ],
  exports: [DOCUMENT_REPOSITORY],
})
export class DocumentsModule {}
