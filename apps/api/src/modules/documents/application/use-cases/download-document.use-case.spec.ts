import { NotFoundException } from '@nestjs/common';
import { DownloadDocumentUseCase } from './download-document.use-case';
import { DocumentRepository } from '../repositories/document.repository';
import { StorageService } from '../../../storage/application/storage.service';
import { Document } from '../../domain/entities/document.entity';

const doc: Document = {
  id: 'doc_001',
  tenantId: 'tenant_A',
  leaseId: 'lease_001',
  fileName: 'lease.pdf',
  mimeType: 'application/pdf',
  size: 1234,
  storageKey: 'documents/uuid.pdf',
  uploadedByUserId: 'user_1',
  deletedAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

describe('DownloadDocumentUseCase', () => {
  const documentRepo = {
    create: jest.fn(),
    findById: jest.fn(),
    findPagedByTenant: jest.fn(),
    findPagedByLeaseTenantContact: jest.fn(),
    softDelete: jest.fn(),
  } as unknown as DocumentRepository;

  const storage = {
    save: jest.fn(),
    read: jest.fn(),
    delete: jest.fn(),
  } as unknown as StorageService;

  let useCase: DownloadDocumentUseCase;

  beforeEach(() => {
    jest.clearAllMocks();
    useCase = new DownloadDocumentUseCase(documentRepo, storage);
  });

  it('returns the document metadata and file bytes', async () => {
    (documentRepo.findById as jest.Mock).mockResolvedValue(doc);
    (storage.read as jest.Mock).mockResolvedValue(Buffer.from('pdf-bytes'));

    const result = await useCase.execute({ id: 'doc_001', tenantId: 'tenant_A' });

    expect(result.document).toEqual(doc);
    expect(result.buffer.toString()).toBe('pdf-bytes');
    expect(documentRepo.findById).toHaveBeenCalledWith('doc_001', 'tenant_A');
    expect(storage.read).toHaveBeenCalledWith('documents/uuid.pdf');
  });

  it('throws NotFoundException and does not read storage when missing/cross-tenant', async () => {
    (documentRepo.findById as jest.Mock).mockResolvedValue(null);

    await expect(
      useCase.execute({ id: 'doc_001', tenantId: 'tenant_B' }),
    ).rejects.toThrow(NotFoundException);
    expect(storage.read).not.toHaveBeenCalled();
  });
});
