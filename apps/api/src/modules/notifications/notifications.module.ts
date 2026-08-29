import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { NOTIFICATIONS_QUEUE } from '../../queues/bullmq/bullmq.module';
import { ContactsModule } from '../contacts/contacts.module';
import { InvoicesModule } from '../invoices/invoices.module';
import { LeasesModule } from '../leases/leases.module';
import { MaintenanceModule } from '../maintenance/maintenance.module';
import { NOTIFICATION_REPOSITORY } from './application/repositories/notification.repository';
import { PrismaNotificationRepository } from './infrastructure/repositories/prisma-notification.repository';
import { NotificationService } from './application/notification.service';
import { NotificationsProcessor } from './infrastructure/notifications.processor';
import { InvoiceReminderScheduler } from './application/schedulers/invoice-reminder.scheduler';
import { LeaseReminderScheduler } from './application/schedulers/lease-reminder.scheduler';
import { ListNotificationsUseCase } from './application/use-cases/list-notifications.use-case';
import { NotificationsController } from './presentation/notifications.controller';

@Module({
  imports: [
    BullModule.registerQueue({ name: NOTIFICATIONS_QUEUE }),
    ContactsModule,
    InvoicesModule,
    LeasesModule,
    MaintenanceModule,
  ],
  controllers: [NotificationsController],
  providers: [
    {
      provide: NOTIFICATION_REPOSITORY,
      useClass: PrismaNotificationRepository,
    },
    NotificationService,
    NotificationsProcessor,
    InvoiceReminderScheduler,
    LeaseReminderScheduler,
    ListNotificationsUseCase,
  ],
  exports: [NOTIFICATION_REPOSITORY],
})
export class NotificationsModule {}
