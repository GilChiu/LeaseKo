import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import {
  JobHandler,
  JobHandlerRegistry,
  JobMessage,
} from '../../../common/jobs/job-handler.registry';
import {
  NOTIFICATIONS_QUEUE,
  NOTIFICATION_JOBS,
} from '../../../common/jobs/job-names';
import {
  INVOICE_REPOSITORY,
  InvoiceRepository,
} from '../../invoices/application/repositories/invoice.repository';
import {
  LEASE_REPOSITORY,
  LeaseRepository,
} from '../../leases/application/repositories/lease.repository';
import {
  MAINTENANCE_REQUEST_REPOSITORY,
  MaintenanceRequestRepository,
} from '../../maintenance/application/repositories/maintenance-request.repository';
import {
  TENANT_CONTACT_REPOSITORY,
  TenantContactRepository,
} from '../../contacts/application/repositories/tenant-contact.repository';
import {
  NOTIFICATION_REPOSITORY,
  NotificationRepository,
} from '../application/repositories/notification.repository';
import { NotificationService } from '../application/notification.service';
import {
  invoiceReminderTemplate,
  leaseExpirationTemplate,
  maintenanceUpdateTemplate,
} from '../application/notification-templates';
import { MaintenanceStatus } from '../../maintenance/domain/entities/maintenance-request.entity';

export interface InvoiceReminderJob {
  tenantId: string;
  invoiceId: string;
  tenantContactId: string;
}

export interface MaintenanceUpdateJob {
  tenantId: string;
  maintenanceRequestId: string;
  unitId: string;
  status: MaintenanceStatus;
}

export interface LeaseExpirationJob {
  tenantId: string;
  leaseId: string;
  tenantContactId: string;
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * NotificationsProcessor — consumes the `notifications` queue. Each job type
 * resolves the recipient (renter email) and message from domain data, then
 * delegates to NotificationService (which records history + sends the email).
 *
 * Idempotency (constitution): before sending, it checks whether an equivalent
 * notification already exists since the start of the day, so cron re-runs and
 * job retries don't produce duplicate emails.
 */
@Injectable()
export class NotificationsProcessor implements JobHandler, OnModuleInit {
  private readonly logger = new Logger(NotificationsProcessor.name);

  constructor(
    @Inject(INVOICE_REPOSITORY)
    private readonly invoices: InvoiceRepository,
    @Inject(LEASE_REPOSITORY)
    private readonly leases: LeaseRepository,
    @Inject(MAINTENANCE_REQUEST_REPOSITORY)
    private readonly maintenance: MaintenanceRequestRepository,
    @Inject(TENANT_CONTACT_REPOSITORY)
    private readonly contacts: TenantContactRepository,
    @Inject(NOTIFICATION_REPOSITORY)
    private readonly notifications: NotificationRepository,
    private readonly notificationService: NotificationService,
    private readonly registry: JobHandlerRegistry,
  ) {}

  onModuleInit(): void {
    this.registry.register(NOTIFICATIONS_QUEUE, this);
  }

  async process(job: JobMessage): Promise<void> {
    switch (job.name) {
      case NOTIFICATION_JOBS.invoiceReminder:
        return this.handleInvoiceReminder(job.data as InvoiceReminderJob);
      case NOTIFICATION_JOBS.maintenanceUpdate:
        return this.handleMaintenanceUpdate(job.data as MaintenanceUpdateJob);
      case NOTIFICATION_JOBS.leaseExpiration:
        return this.handleLeaseExpiration(job.data as LeaseExpirationJob);
      default:
        this.logger.warn(`Unknown notification job: ${job.name}`);
    }
  }

  private startOfToday(): Date {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }

  private async handleInvoiceReminder(data: InvoiceReminderJob): Promise<void> {
    if (await this.notifications.existsRecent('INVOICE_REMINDER', data.invoiceId, this.startOfToday())) {
      return;
    }
    const invoice = await this.invoices.findById(data.invoiceId, data.tenantId);
    const contact = await this.contacts.findById(
      data.tenantContactId,
      data.tenantId,
    );
    if (!invoice || !contact) return;

    const { subject, body } = invoiceReminderTemplate({
      invoiceNumber: invoice.invoiceNumber,
      amount: invoice.amount,
      dueDate: invoice.dueDate,
    });
    await this.notificationService.send({
      tenantId: data.tenantId,
      tenantContactId: contact.id,
      type: 'INVOICE_REMINDER',
      recipientEmail: contact.email,
      subject,
      body,
      relatedType: 'invoice',
      relatedId: invoice.id,
    });
  }

  private async handleMaintenanceUpdate(
    data: MaintenanceUpdateJob,
  ): Promise<void> {
    const request = await this.maintenance.findById(
      data.maintenanceRequestId,
      data.tenantId,
    );
    if (!request) return;

    const lease = await this.leases.findActiveByUnit(data.tenantId, data.unitId);
    if (!lease) return; // no active renter to notify

    const contact = await this.contacts.findById(
      lease.tenantContactId,
      data.tenantId,
    );
    if (!contact) return;

    const { subject, body } = maintenanceUpdateTemplate({
      title: request.title,
      status: request.status,
    });
    await this.notificationService.send({
      tenantId: data.tenantId,
      tenantContactId: contact.id,
      type: 'MAINTENANCE_UPDATE',
      recipientEmail: contact.email,
      subject,
      body,
      relatedType: 'maintenance',
      relatedId: request.id,
    });
  }

  private async handleLeaseExpiration(data: LeaseExpirationJob): Promise<void> {
    if (await this.notifications.existsRecent('LEASE_EXPIRATION', data.leaseId, this.startOfToday())) {
      return;
    }
    const lease = await this.leases.findById(data.leaseId, data.tenantId);
    const contact = await this.contacts.findById(
      data.tenantContactId,
      data.tenantId,
    );
    if (!lease || !contact) return;

    const daysRemaining = Math.ceil(
      (lease.endDate.getTime() - Date.now()) / MS_PER_DAY,
    );
    const { subject, body } = leaseExpirationTemplate({
      endDate: lease.endDate,
      daysRemaining,
    });
    await this.notificationService.send({
      tenantId: data.tenantId,
      tenantContactId: contact.id,
      type: 'LEASE_EXPIRATION',
      recipientEmail: contact.email,
      subject,
      body,
      relatedType: 'lease',
      relatedId: lease.id,
    });
  }
}
