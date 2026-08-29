import { NotFoundException } from '@nestjs/common';
import { DownloadTenantDocumentUseCase } from './download-tenant-document.use-case';
import { DocumentRepository } from '../../../documents/application/repositories/document.repository';
import { Document } from '../../../documents/domain/entities/document.entity';
import { LeaseRepository } from '../../../leases/application/repositories/lease.repository';
import { Lease } from '../../../leases/domain/entities/lease.entity';
import { StorageService } from '../../../storage/application/storage.service';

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

const leaseForContact = (tenantContactId: string): Lease => ({
  id: 'lease_001',
  tenantId: 'tenant_A',
  propertyId: 'prop_001',
  unitId: 'unit_001',
  tenantContactId,
  status: 'ACTIVE',
  startDate: new Date(),
  endDate: new Date(),
  monthlyRent: 25000,
  depositAmount: null,
  notes: null,
  deletedAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
});

describe('DownloadTenantDocumentUseCase', () => {
  const documentRepo = {
    create: jest.fn(),
    findById: jest.fn(),
    findPagedByTenant: jest.fn(),
    findPagedByLeaseTenantContact: jest.fn(),
    softDelete: jest.fn(),
  } as unknown as DocumentRepository;

  const leaseRepo = {
    create: jest.fn(),
    findPagedByTenant: jest.fn(),
    findById: jest.fn(),
    activate: jest.fn(),
    expire: jest.fn(),
    terminate: jest.fn(),
    hasActiveLeaseForUnit: jest.fn(),
    findActiveByTenant: jest.fn(),
    findActiveByTenantContact: jest.fn(),
    findActiveByUnit: jest.fn(),
    findActiveExpiringBefore: jest.fn(),  } as unknown as LeaseRepository;

  const storage = {
    save: jest.fn(),
    read: jest.fn(),
    delete: jest.fn(),
  } as unknown as StorageService;

  let useCase: DownloadTenantDocumentUseCase;

  beforeEach(() => {
    jest.clearAllMocks();
    useCase = new DownloadTenantDocumentUseCase(documentRepo, leaseRepo, storage);
  });

  it('returns the file when the document belongs to the renter\'s lease', async () => {
    (documentRepo.findById as jest.Mock).mockResolvedValue(doc);
    (leaseRepo.findById as jest.Mock).mockResolvedValue(
      leaseForContact('contact_001'),
    );
    (storage.read as jest.Mock).mockResolvedValue(Buffer.from('pdf-bytes'));

    const result = await useCase.execute({
      id: 'doc_001',
      tenantId: 'tenant_A',
      tenantContactId: 'contact_001',
    });

    expect(result.document).toEqual(doc);
    expect(result.buffer.toString()).toBe('pdf-bytes');
  });

  it('throws NotFoundException when the document is not found', async () => {
    (documentRepo.findById as jest.Mock).mockResolvedValue(null);

    await expect(
      useCase.execute({
        id: 'doc_001',
        tenantId: 'tenant_A',
        tenantContactId: 'contact_001',
      }),
    ).rejects.toThrow(NotFoundException);
    expect(storage.read).not.toHaveBeenCalled();
  });

  it('throws NotFoundException when the lease belongs to a different contact', async () => {
    (documentRepo.findById as jest.Mock).mockResolvedValue(doc);
    (leaseRepo.findById as jest.Mock).mockResolvedValue(
      leaseForContact('contact_OTHER'),
    );

    await expect(
      useCase.execute({
        id: 'doc_001',
        tenantId: 'tenant_A',
        tenantContactId: 'contact_001',
      }),
    ).rejects.toThrow(NotFoundException);
    expect(storage.read).not.toHaveBeenCalled();
  });

  it('throws NotFoundException when the lease is not found', async () => {
    (documentRepo.findById as jest.Mock).mockResolvedValue(doc);
    (leaseRepo.findById as jest.Mock).mockResolvedValue(null);

    await expect(
      useCase.execute({
        id: 'doc_001',
        tenantId: 'tenant_A',
        tenantContactId: 'contact_001',
      }),
    ).rejects.toThrow(NotFoundException);
    expect(storage.read).not.toHaveBeenCalled();
  });
});
