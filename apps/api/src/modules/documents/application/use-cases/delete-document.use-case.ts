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

export interface DeleteDocumentUseCaseInput {
  id: string;
  tenantId: string;
}

/**
 * DeleteDocumentUseCase (US 25.1). Soft-deletes the metadata row, then removes
 * the stored blob (idempotent). The row is retained (deletedAt) for audit;
 * every read query filters deletedAt: null so it becomes inaccessible.
 */
@Injectable()
export class DeleteDocumentUseCase {
  constructor(
    @Inject(DOCUMENT_REPOSITORY)
    private readonly documents: DocumentRepository,
    @Inject(STORAGE_SERVICE)
    private readonly storage: StorageService,
  ) {}

  async execute(input: DeleteDocumentUseCaseInput): Promise<Document> {
    const deleted = await this.documents.softDelete(input.id, input.tenantId);
    if (!deleted) {
      throw new NotFoundException('Document not found.');
    }
    await this.storage.delete(deleted.storageKey);
    return deleted;
  }
}
