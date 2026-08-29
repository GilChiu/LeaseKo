export interface Document {
  id: string;
  tenantId: string;
  leaseId: string;
  fileName: string;
  mimeType: string;
  size: number;
  storageKey: string;
  uploadedByUserId: string;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}
