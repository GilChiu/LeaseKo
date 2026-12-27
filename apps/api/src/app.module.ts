import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { appConfig } from "./common/config/app.config";
import { databaseConfig } from "./common/config/database.config";
import { redisConfig } from "./common/config/redis.config";
import { clerkConfig } from "./common/config/clerk.config";
import { storageConfig } from "./common/config/storage.config";
import { emailConfig } from "./common/config/email.config";
import { stripeConfig } from "./common/config/stripe.config";
import { validationSchema } from "./common/config/validation.schema";
import { HealthModule } from "./modules/health/health.module";
import { SystemModule } from "./modules/system/system.module";
import { AuthModule } from "./modules/auth/auth.module";
import { OrganizationsModule } from "./modules/organizations/organizations.module";
import { TenantsModule } from "./modules/tenants/tenants.module";
import { UsersModule } from "./modules/users/users.module";
import { TenantContextModule } from "./modules/tenant-context/tenant-context.module";
import { DatabaseModule } from "./database/prisma/prisma.module";
import { QueuesModule } from "./queues/bullmq/bullmq.module";
import { PropertiesModule } from "./modules/properties/properties.module";
import { UnitsModule } from "./modules/units/units.module";
import { ContactsModule } from "./modules/contacts/contacts.module";
import { InvoicesModule } from "./modules/invoices/invoices.module";
import { LeasesModule } from "./modules/leases/leases.module";
import { PaymentsModule } from "./modules/payments/payments.module";
import { MaintenanceModule } from "./modules/maintenance/maintenance.module";
import { DashboardModule } from "./modules/dashboard/dashboard.module";
import { TenantPortalModule } from "./modules/tenant-portal/tenant-portal.module";
import { StorageModule } from "./modules/storage/storage.module";
import { DocumentsModule } from "./modules/documents/documents.module";
import { EmailModule } from "./modules/email/email.module";
import { NotificationsModule } from "./modules/notifications/notifications.module";
import { ReportsModule } from "./modules/reports/reports.module";
import { BillingModule } from "./modules/billing/billing.module";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [
        appConfig,
        databaseConfig,
        redisConfig,
        clerkConfig,
        storageConfig,
        emailConfig,
        stripeConfig,
      ],
      validationSchema,
      validationOptions: {
        allowUnknown: true,
        abortEarly: true,
      },
    }),
    HealthModule,
    SystemModule,
    AuthModule,
    TenantsModule,
    UsersModule,
    OrganizationsModule,
    TenantContextModule,
    DatabaseModule,
    QueuesModule,
    PropertiesModule,
    UnitsModule,
    ContactsModule,
    LeasesModule,
    InvoicesModule,
    PaymentsModule,
    MaintenanceModule,
    DashboardModule,
    StorageModule,
    DocumentsModule,
    EmailModule,
    NotificationsModule,
    ReportsModule,
    TenantPortalModule,
    BillingModule,
  ],
})
export class AppModule {}
