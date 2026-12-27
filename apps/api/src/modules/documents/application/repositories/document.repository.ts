import { Document } from '../../domain/entities/document.entity';
import {
  CreateDocumentInput,
  FindPagedByTenantContactOptions,
  FindPagedByTenantOptions,
  PagedDocuments,
} from '../types/document-repository.types';

export const DOCUMENT_REPOSITORY = Symbol('DOCUMENT_REPOSITORY');

export interface DocumentRepository {
  create(input: CreateDocumentInput): Promise<Document>;

  findById(id: string, tenantId: string): Promise<Document | null>;

  findPagedByTenant(
    tenantId: string,
    options: FindPagedByTenantOptions,
  ): Promise<PagedDocuments>;

  /**
   * List documents belonging to a renter's leases (documents whose lease's
   * tenantContactId matches). Used by the tenant portal.
   */
  findPagedByLeaseTenantContact(
    tenantId: string,
    tenantContactId: string,
    options: FindPagedByTenantContactOptions,
  ): Promise<PagedDocuments>;

  /**
   * Total bytes stored by a tenant's active (non-deleted) documents.
   * Used for subscription storage-limit checks before accepting an upload.
   * Returns 0 when the tenant has no documents.
   */
  sumSizeByTenant(tenantId: string): Promise<number>;

  softDelete(id: string, tenantId: string): Promise<Document | null>;
}
