import { NotFoundException } from '@nestjs/common';
import { DeleteDocumentUseCase } from './delete-document.use-case';
import { DocumentRepository } from '../repositories/document.repository';
import { StorageService } from '../../../storage/application/storage.service';
import { Document } from '../../domain/entities/document.entity';

const deletedDoc: Document = {
  id: 'doc_001',
  tenantId: 'tenant_A',
  leaseId: 'lease_001',
  fileName: 'lease.pdf',
  mimeType: 'application/pdf',
  size: 1234,
  storageKey: 'documents/uuid.pdf',
  uploadedByUserId: 'user_1',
  deletedAt: new Date(),
  createdAt: new Date(),
  updatedAt: new Date(),
};

describe('DeleteDocumentUseCase', () => {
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

  let useCase: DeleteDocumentUseCase;

  beforeEach(() => {
    jest.clearAllMocks();
    useCase = new DeleteDocumentUseCase(documentRepo, storage);
  });

  it('soft-deletes the row and removes the stored blob', async () => {
    (documentRepo.softDelete as jest.Mock).mockResolvedValue(deletedDoc);

    const result = await useCase.execute({ id: 'doc_001', tenantId: 'tenant_A' });

    expect(result).toEqual(deletedDoc);
    expect(documentRepo.softDelete).toHaveBeenCalledWith('doc_001', 'tenant_A');
    expect(storage.delete).toHaveBeenCalledWith('documents/uuid.pdf');
  });

  it('throws NotFoundException and does not touch storage when missing/cross-tenant', async () => {
    (documentRepo.softDelete as jest.Mock).mockResolvedValue(null);

    await expect(
      useCase.execute({ id: 'doc_001', tenantId: 'tenant_B' }),
    ).rejects.toThrow(NotFoundException);
    expect(storage.delete).not.toHaveBeenCalled();
  });
});
