import { randomUUID } from 'crypto';
import { extname } from 'path';
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  LEASE_REPOSITORY,
  LeaseRepository,
} from '../../../leases/application/repositories/lease.repository';
import {
  STORAGE_SERVICE,
  StorageService,
} from '../../../storage/application/storage.service';
import {
  DOCUMENT_REPOSITORY,
  DocumentRepository,
} from '../repositories/document.repository';
import { SubscriptionLimitService } from '../../../billing/application/services/subscription-limit.service';
import { Document } from '../../domain/entities/document.entity';

export interface UploadDocumentUseCaseInput {
  tenantId: string;
  uploadedByUserId: string;
  leaseId: string;
  fileName: string;
  mimeType: string;
  size: number;
  buffer: Buffer;
}

/**
 * UploadDocumentUseCase (US 25.1). Validates the lease belongs to the tenant
 * BEFORE any storage write (so a rejected upload never leaves an orphan blob),
 * persists the bytes via the StorageService port, then records metadata.
 */
@Injectable()
export class UploadDocumentUseCase {
  constructor(
    @Inject(LEASE_REPOSITORY)
    private readonly leases: LeaseRepository,
    @Inject(DOCUMENT_REPOSITORY)
    private readonly documents: DocumentRepository,
    @Inject(STORAGE_SERVICE)
    private readonly storage: StorageService,
    private readonly limits: SubscriptionLimitService,
  ) {}

  async execute(input: UploadDocumentUseCaseInput): Promise<Document> {
    const lease = await this.leases.findById(input.leaseId, input.tenantId);
    if (!lease) {
      throw new NotFoundException('Lease not found.');
    }

    // Checked before the storage write, for the same reason the lease is:
    // a rejected upload must not leave an orphan blob behind.
    const currentBytes = await this.documents.sumSizeByTenant(input.tenantId);
    await this.limits.assertCanUploadDocument(
      input.tenantId,
      currentBytes,
      input.size,
    );

    const storageKey = `documents/${randomUUID()}${extname(input.fileName)}`;
    await this.storage.save(storageKey, input.buffer);

    return this.documents.create({
      tenantId: input.tenantId,
      leaseId: input.leaseId,
      fileName: input.fileName,
      mimeType: input.mimeType,
      size: input.size,
      storageKey,
      uploadedByUserId: input.uploadedByUserId,
    });
  }
}
