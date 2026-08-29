import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  STORAGE_SERVICE,
  StorageService,
} from '../../../storage/application/storage.service';
import {
  DOCUMENT_REPOSITORY,
  DocumentRepository,
} from '../repositories/document.repository';
import { Document } from '../../domain/entities/document.entity';

export interface DownloadDocumentUseCaseInput {
  id: string;
  tenantId: string;
}

export interface DownloadedDocument {
  document: Document;
  buffer: Buffer;
}

/**
 * DownloadDocumentUseCase (US 25.1). Landlord download — scoped to the tenant.
 */
@Injectable()
export class DownloadDocumentUseCase {
  constructor(
    @Inject(DOCUMENT_REPOSITORY)
    private readonly documents: DocumentRepository,
    @Inject(STORAGE_SERVICE)
    private readonly storage: StorageService,
  ) {}

  async execute(
    input: DownloadDocumentUseCaseInput,
  ): Promise<DownloadedDocument> {
    const document = await this.documents.findById(input.id, input.tenantId);
    if (!document) {
      throw new NotFoundException('Document not found.');
    }
    const buffer = await this.storage.read(document.storageKey);
    return { document, buffer };
  }
}
