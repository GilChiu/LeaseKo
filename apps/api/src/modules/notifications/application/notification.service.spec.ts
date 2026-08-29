import { NotificationService } from './notification.service';
import { NotificationRepository } from './repositories/notification.repository';
import { EmailService } from '../../email/application/email.service';
import { Notification } from '../domain/entities/notification.entity';

const pending: Notification = {
  id: 'ntf_001',
  tenantId: 'tenant_A',
  tenantContactId: 'contact_001',
  type: 'INVOICE_REMINDER',
  status: 'PENDING',
  recipientEmail: 'renter@example.com',
  subject: 'Reminder',
  body: 'Your invoice is due.',
  relatedType: 'invoice',
  relatedId: 'inv_001',
  sentAt: null,
  error: null,
  deletedAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const input = {
  tenantId: 'tenant_A',
  tenantContactId: 'contact_001',
  type: 'INVOICE_REMINDER' as const,
  recipientEmail: 'renter@example.com',
  subject: 'Reminder',
  body: 'Your invoice is due.',
  relatedType: 'invoice',
  relatedId: 'inv_001',
};

describe('NotificationService', () => {
  const repo = {
    create: jest.fn(),
    markSent: jest.fn(),
    markFailed: jest.fn(),
    findPagedByTenant: jest.fn(),
    findPagedByTenantContact: jest.fn(),
    existsRecent: jest.fn(),
  } as unknown as NotificationRepository;

  const email = { send: jest.fn() } as unknown as EmailService;

  let service: NotificationService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new NotificationService(repo, email);
    (repo.create as jest.Mock).mockResolvedValue(pending);
  });

  it('records a row, sends the email, and marks it SENT', async () => {
    (repo.markSent as jest.Mock).mockResolvedValue({
      ...pending,
      status: 'SENT',
    });

    const result = await service.send(input);

    expect(repo.create).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'INVOICE_REMINDER', relatedId: 'inv_001' }),
    );
    expect(email.send).toHaveBeenCalledWith({
      to: 'renter@example.com',
      subject: 'Reminder',
      body: 'Your invoice is due.',
    });
    expect(repo.markSent).toHaveBeenCalledWith('ntf_001');
    expect(result.status).toBe('SENT');
  });

  it('marks the notification FAILED when the email send throws', async () => {
    (email.send as jest.Mock).mockRejectedValue(new Error('smtp down'));
    (repo.markFailed as jest.Mock).mockResolvedValue({
      ...pending,
      status: 'FAILED',
    });

    const result = await service.send(input);

    expect(repo.markFailed).toHaveBeenCalledWith('ntf_001', 'smtp down');
    expect(result.status).toBe('FAILED');
  });
});
