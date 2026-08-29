import { Inject, Injectable } from '@nestjs/common';
import {
  DOCUMENT_REPOSITORY,
  DocumentRepository,
} from '../../../documents/application/repositories/document.repository';
import { PagedDocuments } from '../../../documents/application/types/document-repository.types';

export interface ListTenantDocumentsUseCaseInput {
  tenantId: string;
  tenantContactId: string;
  page: number;
  limit: number;
}

/**
 * ListTenantDocumentsUseCase (US 25.2) — documents across the renter's own
 * leases, resolved via the lease→tenantContactId relation, so a renter only
 * ever sees documents for leases they hold.
 *
 * Architecture rules (NON-NEGOTIABLE per constitution):
 * - MUST NOT import PrismaService or @prisma/client.
 * - tenantId AND tenantContactId come from verified request context only.
 */
@Injectable()
export class ListTenantDocumentsUseCase {
  constructor(
    @Inject(DOCUMENT_REPOSITORY)
    private readonly documents: DocumentRepository,
  ) {}

  async execute(
    input: ListTenantDocumentsUseCaseInput,
  ): Promise<PagedDocuments> {
    return this.documents.findPagedByLeaseTenantContact(
      input.tenantId,
      input.tenantContactId,
      { page: input.page, limit: input.limit },
    );
  }
}
