import { Document } from '../../domain/entities/document.entity';

export interface CreateDocumentInput {
  tenantId: string;
  leaseId: string;
  fileName: string;
  mimeType: string;
  size: number;
  storageKey: string;
  uploadedByUserId: string;
}

export interface FindPagedByTenantOptions {
  page: number;
  limit: number;
  leaseId?: string;
}

export interface FindPagedByTenantContactOptions {
  page: number;
  limit: number;
}

export interface PagedDocuments {
  items: Document[];
  total: number;
}
