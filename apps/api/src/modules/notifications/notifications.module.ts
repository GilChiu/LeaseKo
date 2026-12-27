import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { NOTIFICATIONS_QUEUE } from '../../common/jobs/job-names';
import { ContactsModule } from '../contacts/contacts.module';
import { InvoicesModule } from '../invoices/invoices.module';
import { LeasesModule } from '../leases/leases.module';
import { MaintenanceModule } from '../maintenance/maintenance.module';
import { NOTIFICATION_REPOSITORY } from './application/repositories/notification.repository';
import { PrismaNotificationRepository } from './infrastructure/repositories/prisma-notification.repository';
import { NotificationService } from './application/notification.service';
import { NotificationsProcessor } from './infrastructure/notifications.processor';
import { EnqueueInvoiceRemindersUseCase } from './application/use-cases/enqueue-invoice-reminders.use-case';
import { EnqueueLeaseRemindersUseCase } from './application/use-cases/enqueue-lease-reminders.use-case';
import { ReminderCronTrigger } from './infrastructure/reminder-cron.trigger';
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
    EnqueueInvoiceRemindersUseCase,
    EnqueueLeaseRemindersUseCase,
    ReminderCronTrigger,
    ListNotificationsUseCase,
  ],
  exports: [NOTIFICATION_REPOSITORY],
})
export class NotificationsModule {}
