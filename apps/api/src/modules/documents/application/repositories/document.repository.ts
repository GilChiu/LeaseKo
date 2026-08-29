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

  softDelete(id: string, tenantId: string): Promise<Document | null>;
}
