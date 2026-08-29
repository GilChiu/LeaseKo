import { ListTenantNotificationsUseCase } from './list-tenant-notifications.use-case';
import { NotificationRepository } from '../../../notifications/application/repositories/notification.repository';
import { Notification } from '../../../notifications/domain/entities/notification.entity';
import { PagedNotifications } from '../../../notifications/application/types/notification-repository.types';

const mockNotification: Notification = {
  id: 'ntf_001',
  tenantId: 'tenant_A',
  tenantContactId: 'contact_001',
  type: 'MAINTENANCE_UPDATE',
  status: 'SENT',
  recipientEmail: 'renter@example.com',
  subject: 'Maintenance update',
  body: 'Your request is now in progress.',
  relatedType: 'MaintenanceRequest',
  relatedId: 'mnt_001',
  sentAt: new Date(),
  error: null,
  deletedAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

describe('ListTenantNotificationsUseCase', () => {
  const mockRepo: NotificationRepository = {
    create: jest.fn(),
    markSent: jest.fn(),
    markFailed: jest.fn(),
    findPagedByTenant: jest.fn(),
    findPagedByTenantContact: jest.fn(),
    existsRecent: jest.fn(),
  };

  let useCase: ListTenantNotificationsUseCase;

  beforeEach(() => {
    jest.clearAllMocks();
    useCase = new ListTenantNotificationsUseCase(mockRepo);
  });

  it("returns the renter's paginated notifications", async () => {
    const paged: PagedNotifications = { items: [mockNotification], total: 1 };
    (mockRepo.findPagedByTenantContact as jest.Mock).mockResolvedValue(paged);

    const result = await useCase.execute({
      tenantId: 'tenant_A',
      tenantContactId: 'contact_001',
      page: 1,
      limit: 20,
    });

    expect(result).toEqual(paged);
  });

  it('forwards tenant, contact, and pagination to the repository', async () => {
    (mockRepo.findPagedByTenantContact as jest.Mock).mockResolvedValue({
      items: [],
      total: 0,
    });

    await useCase.execute({
      tenantId: 'tenant_A',
      tenantContactId: 'contact_001',
      page: 3,
      limit: 15,
    });

    expect(mockRepo.findPagedByTenantContact).toHaveBeenCalledWith(
      'tenant_A',
      'contact_001',
      { page: 3, limit: 15 },
    );
  });

  describe('cross-tenant isolation', () => {
    it('scopes the query to the caller tenant + contact and never the workspace-wide method', async () => {
      (mockRepo.findPagedByTenantContact as jest.Mock).mockResolvedValue({
        items: [],
        total: 0,
      });

      await useCase.execute({
        tenantId: 'tenant_A',
        tenantContactId: 'contact_001',
        page: 1,
        limit: 20,
      });

      // Renters must never reach the landlord-scoped listing.
      expect(mockRepo.findPagedByTenant).not.toHaveBeenCalled();
      // The only call carries the verified caller identity — no foreign
      // tenant/contact can be substituted.
      expect(mockRepo.findPagedByTenantContact).toHaveBeenCalledTimes(1);
      const [tenantId, tenantContactId] = (
        mockRepo.findPagedByTenantContact as jest.Mock
      ).mock.calls[0];
      expect(tenantId).toBe('tenant_A');
      expect(tenantContactId).toBe('contact_001');
    });
  });

  it('propagates repository errors', async () => {
    (mockRepo.findPagedByTenantContact as jest.Mock).mockRejectedValue(
      new Error('DB connection failed'),
    );

    await expect(
      useCase.execute({
        tenantId: 'tenant_A',
        tenantContactId: 'contact_001',
        page: 1,
        limit: 20,
      }),
    ).rejects.toThrow('DB connection failed');
  });
});
