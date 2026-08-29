import { ListTenantDocumentsUseCase } from './list-tenant-documents.use-case';
import { DocumentRepository } from '../../../documents/application/repositories/document.repository';
import { PagedDocuments } from '../../../documents/application/types/document-repository.types';

describe('ListTenantDocumentsUseCase', () => {
  const documentRepo = {
    create: jest.fn(),
    findById: jest.fn(),
    findPagedByTenant: jest.fn(),
    findPagedByLeaseTenantContact: jest.fn(),
    softDelete: jest.fn(),
  } as unknown as DocumentRepository;

  let useCase: ListTenantDocumentsUseCase;

  beforeEach(() => {
    jest.clearAllMocks();
    useCase = new ListTenantDocumentsUseCase(documentRepo);
  });

  it('scopes the query to the renter tenant + contact', async () => {
    const paged: PagedDocuments = { items: [], total: 0 };
    (
      documentRepo.findPagedByLeaseTenantContact as jest.Mock
    ).mockResolvedValue(paged);

    const result = await useCase.execute({
      tenantId: 'tenant_A',
      tenantContactId: 'contact_001',
      page: 1,
      limit: 20,
    });

    expect(result).toEqual(paged);
    expect(documentRepo.findPagedByLeaseTenantContact).toHaveBeenCalledWith(
      'tenant_A',
      'contact_001',
      { page: 1, limit: 20 },
    );
  });
});
