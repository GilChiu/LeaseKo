import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  DOCUMENT_REPOSITORY,
  DocumentRepository,
} from '../../../documents/application/repositories/document.repository';
import { Document } from '../../../documents/domain/entities/document.entity';
import {
  LEASE_REPOSITORY,
  LeaseRepository,
} from '../../../leases/application/repositories/lease.repository';
import {
  STORAGE_SERVICE,
  StorageService,
} from '../../../storage/application/storage.service';

export interface DownloadTenantDocumentUseCaseInput {
  id: string;
  tenantId: string;
  tenantContactId: string;
}

export interface DownloadedTenantDocument {
  document: Document;
  buffer: Buffer;
}

/**
 * DownloadTenantDocumentUseCase (US 25.2) — a renter downloads a document only
 * if it belongs to a lease they hold. The document's lease is loaded (scoped to
 * the tenant) and its tenantContactId is compared to the caller's; any mismatch
 * is reported as NotFound (indistinguishable — no information leak).
 *
 * Architecture rules (NON-NEGOTIABLE per constitution):
 * - MUST NOT import PrismaService or @prisma/client.
 * - tenantId AND tenantContactId come from verified request context only.
 */
@Injectable()
export class DownloadTenantDocumentUseCase {
  constructor(
    @Inject(DOCUMENT_REPOSITORY)
    private readonly documents: DocumentRepository,
    @Inject(LEASE_REPOSITORY)
    private readonly leases: LeaseRepository,
    @Inject(STORAGE_SERVICE)
    private readonly storage: StorageService,
  ) {}

  async execute(
    input: DownloadTenantDocumentUseCaseInput,
  ): Promise<DownloadedTenantDocument> {
    const document = await this.documents.findById(input.id, input.tenantId);
    if (!document) {
      throw new NotFoundException('Document not found.');
    }

    const lease = await this.leases.findById(document.leaseId, input.tenantId);
    if (!lease || lease.tenantContactId !== input.tenantContactId) {
      throw new NotFoundException('Document not found.');
    }

    const buffer = await this.storage.read(document.storageKey);
    return { document, buffer };
  }
}
