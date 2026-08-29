import { Inject, Injectable } from '@nestjs/common';
import {
  DOCUMENT_REPOSITORY,
  DocumentRepository,
} from '../repositories/document.repository';
import { PagedDocuments } from '../types/document-repository.types';

export interface ListDocumentsUseCaseInput {
  tenantId: string;
  page: number;
  limit: number;
  leaseId?: string;
}

@Injectable()
export class ListDocumentsUseCase {
  constructor(
    @Inject(DOCUMENT_REPOSITORY)
    private readonly documents: DocumentRepository,
  ) {}

  async execute(input: ListDocumentsUseCaseInput): Promise<PagedDocuments> {
    return this.documents.findPagedByTenant(input.tenantId, {
      page: input.page,
      limit: input.limit,
      leaseId: input.leaseId,
    });
  }
}
