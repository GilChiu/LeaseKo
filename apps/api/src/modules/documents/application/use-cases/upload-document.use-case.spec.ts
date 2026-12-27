import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { UploadDocumentUseCase } from './upload-document.use-case';
import { LeaseRepository } from '../../../leases/application/repositories/lease.repository';
import { Lease } from '../../../leases/domain/entities/lease.entity';
import { DocumentRepository } from '../repositories/document.repository';
import { StorageService } from '../../../storage/application/storage.service';
import { Document } from '../../domain/entities/document.entity';
import { SubscriptionLimitService } from '../../../billing/application/services/subscription-limit.service';

const lease: Lease = {
  id: 'lease_001',
  tenantId: 'tenant_A',
  propertyId: 'prop_001',
  unitId: 'unit_001',
  tenantContactId: 'contact_001',
  status: 'ACTIVE',
  startDate: new Date(),
  endDate: new Date(),
  monthlyRent: 25000,
  depositAmount: null,
  notes: null,
  deletedAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const createdDoc: Document = {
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

function baseInput(overrides: Partial<Parameters<UploadDocumentUseCase['execute']>[0]> = {}) {
  return {
    tenantId: 'tenant_A',
    uploadedByUserId: 'user_1',
    leaseId: 'lease_001',
    fileName: 'lease.pdf',
    mimeType: 'application/pdf',
    size: 1234,
    buffer: Buffer.from('pdf-bytes'),
    ...overrides,
  };
}

describe('UploadDocumentUseCase', () => {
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

  const documentRepo = {
    create: jest.fn(),
    findById: jest.fn(),
    findPagedByTenant: jest.fn(),
    findPagedByLeaseTenantContact: jest.fn(),
    sumSizeByTenant: jest.fn(),
    softDelete: jest.fn(),
  } as unknown as DocumentRepository;

  const storage = {
    save: jest.fn(),
    read: jest.fn(),
    delete: jest.fn(),
  } as unknown as StorageService;

  const limits = {
    assertCanUploadDocument: jest.fn(),
  } as unknown as SubscriptionLimitService;

  let useCase: UploadDocumentUseCase;

  beforeEach(() => {
    jest.clearAllMocks();
    (documentRepo.sumSizeByTenant as jest.Mock).mockResolvedValue(0);
    useCase = new UploadDocumentUseCase(
      leaseRepo,
      documentRepo,
      storage,
      limits,
    );
  });

  it('validates the lease, stores bytes, and records metadata', async () => {
    (leaseRepo.findById as jest.Mock).mockResolvedValue(lease);
    (documentRepo.create as jest.Mock).mockResolvedValue(createdDoc);

    const result = await useCase.execute(baseInput());

    expect(result).toEqual(createdDoc);
    expect(leaseRepo.findById).toHaveBeenCalledWith('lease_001', 'tenant_A');
    // storage key is generated and passed to both storage.save and create
    const savedKey = (storage.save as jest.Mock).mock.calls[0][0];
    expect(savedKey).toMatch(/^documents\/.+\.pdf$/);
    expect(storage.save).toHaveBeenCalledWith(savedKey, expect.any(Buffer));
    const createArg = (documentRepo.create as jest.Mock).mock.calls[0][0];
    expect(createArg).toMatchObject({
      tenantId: 'tenant_A',
      leaseId: 'lease_001',
      storageKey: savedKey,
      uploadedByUserId: 'user_1',
    });
  });

  it('throws NotFoundException and writes nothing when the lease is not found', async () => {
    (leaseRepo.findById as jest.Mock).mockResolvedValue(null);

    await expect(useCase.execute(baseInput())).rejects.toThrow(
      NotFoundException,
    );
    expect(storage.save).not.toHaveBeenCalled();
    expect(documentRepo.create).not.toHaveBeenCalled();
  });

  it('scopes the lease lookup to the caller tenant', async () => {
    (leaseRepo.findById as jest.Mock).mockResolvedValue(null);

    await expect(
      useCase.execute(baseInput({ tenantId: 'tenant_B' })),
    ).rejects.toThrow(NotFoundException);

    expect(leaseRepo.findById).toHaveBeenCalledWith('lease_001', 'tenant_B');
  });

  describe('subscription storage limits', () => {
    it("checks the incoming size against the tenant's stored bytes", async () => {
      (leaseRepo.findById as jest.Mock).mockResolvedValue(lease);
      (documentRepo.create as jest.Mock).mockResolvedValue(createdDoc);
      (documentRepo.sumSizeByTenant as jest.Mock).mockResolvedValueOnce(2048);

      const input = baseInput();
      await useCase.execute(input);

      expect(documentRepo.sumSizeByTenant).toHaveBeenCalledWith('tenant_A');
      expect(limits.assertCanUploadDocument).toHaveBeenCalledWith(
        'tenant_A',
        2048,
        input.size,
      );
    });

    // The limit is checked before the blob is written, so a rejected upload
    // cannot leave an orphan file behind.
    it('writes nothing when the storage limit is exceeded', async () => {
      (leaseRepo.findById as jest.Mock).mockResolvedValue(lease);
      const limitError = new ForbiddenException({
        code: 'PLAN_LIMIT_EXCEEDED',
        message: 'Your plan allows up to 500 MB of document storage.',
      });
      (limits.assertCanUploadDocument as jest.Mock).mockRejectedValueOnce(
        limitError,
      );

      await expect(useCase.execute(baseInput())).rejects.toBe(limitError);
      expect(storage.save).not.toHaveBeenCalled();
      expect(documentRepo.create).not.toHaveBeenCalled();
    });
  });
});
