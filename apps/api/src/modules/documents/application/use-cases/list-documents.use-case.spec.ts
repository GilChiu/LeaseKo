import { ListDocumentsUseCase } from './list-documents.use-case';
import { DocumentRepository } from '../repositories/document.repository';
import { PagedDocuments } from '../types/document-repository.types';

describe('ListDocumentsUseCase', () => {
  const documentRepo = {
    create: jest.fn(),
    findById: jest.fn(),
    findPagedByTenant: jest.fn(),
    findPagedByLeaseTenantContact: jest.fn(),
    softDelete: jest.fn(),
  } as unknown as DocumentRepository;

  let useCase: ListDocumentsUseCase;

  beforeEach(() => {
    jest.clearAllMocks();
    useCase = new ListDocumentsUseCase(documentRepo);
  });

  it('forwards pagination and leaseId filter to the repository', async () => {
    const paged: PagedDocuments = { items: [], total: 0 };
    (documentRepo.findPagedByTenant as jest.Mock).mockResolvedValue(paged);

    const result = await useCase.execute({
      tenantId: 'tenant_A',
      page: 2,
      limit: 10,
      leaseId: 'lease_001',
    });

    expect(result).toEqual(paged);
    expect(documentRepo.findPagedByTenant).toHaveBeenCalledWith('tenant_A', {
      page: 2,
      limit: 10,
      leaseId: 'lease_001',
    });
  });

  it('scopes the query to the caller tenant', async () => {
    (documentRepo.findPagedByTenant as jest.Mock).mockResolvedValue({
      items: [],
      total: 0,
    });

    await useCase.execute({ tenantId: 'tenant_B', page: 1, limit: 20 });

    const callArgs = (documentRepo.findPagedByTenant as jest.Mock).mock.calls[0];
    expect(callArgs[0]).toBe('tenant_B');
  });
});
