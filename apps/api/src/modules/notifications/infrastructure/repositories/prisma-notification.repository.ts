import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { tenantFilter } from '../../../../common/utils/tenant-filter.util';
import { NotificationRepository } from '../../application/repositories/notification.repository';
import { Notification } from '../../domain/entities/notification.entity';
import {
  CreateNotificationInput,
  FindPagedByTenantContactOptions,
  FindPagedByTenantOptions,
  PagedNotifications,
} from '../../application/types/notification-repository.types';

type PrismaNotification = Prisma.NotificationGetPayload<object>;

@Injectable()
export class PrismaNotificationRepository implements NotificationRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(input: CreateNotificationInput): Promise<Notification> {
    const record = await this.prisma.notification.create({
      data: {
        tenantId: input.tenantId,
        tenantContactId: input.tenantContactId,
        type: input.type,
        status: 'PENDING',
        recipientEmail: input.recipientEmail,
        subject: input.subject,
        body: input.body,
        relatedType: input.relatedType,
        relatedId: input.relatedId,
      },
    });
    return this.toEntity(record);
  }

  async markSent(id: string): Promise<Notification | null> {
    const record = await this.prisma.notification.update({
      where: { id },
      data: { status: 'SENT', sentAt: new Date(), error: null },
    });
    return this.toEntity(record);
  }

  async markFailed(id: string, error: string): Promise<Notification | null> {
    const record = await this.prisma.notification.update({
      where: { id },
      data: { status: 'FAILED', error },
    });
    return this.toEntity(record);
  }

  async findPagedByTenant(
    tenantId: string,
    { page, limit, type }: FindPagedByTenantOptions,
  ): Promise<PagedNotifications> {
    const skip = (page - 1) * limit;
    const where = {
      ...tenantFilter(tenantId),
      deletedAt: null,
      ...(type ? { type } : {}),
    };

    const [records, total] = await this.prisma.$transaction([
      this.prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.notification.count({ where }),
    ]);

    return { items: records.map((r) => this.toEntity(r)), total };
  }

  async findPagedByTenantContact(
    tenantId: string,
    tenantContactId: string,
    { page, limit }: FindPagedByTenantContactOptions,
  ): Promise<PagedNotifications> {
    const skip = (page - 1) * limit;
    const where = {
      ...tenantFilter(tenantId),
      tenantContactId,
      deletedAt: null,
    };

    const [records, total] = await this.prisma.$transaction([
      this.prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.notification.count({ where }),
    ]);

    return { items: records.map((r) => this.toEntity(r)), total };
  }

  async existsRecent(
    type: string,
    relatedId: string,
    since: Date,
  ): Promise<boolean> {
    const count = await this.prisma.notification.count({
      where: {
        type: type as PrismaNotification['type'],
        relatedId,
        createdAt: { gte: since },
      },
    });
    return count > 0;
  }

  private toEntity(record: PrismaNotification): Notification {
    return {
      id: record.id,
      tenantId: record.tenantId,
      tenantContactId: record.tenantContactId,
      type: record.type as Notification['type'],
      status: record.status as Notification['status'],
      recipientEmail: record.recipientEmail,
      subject: record.subject,
      body: record.body,
      relatedType: record.relatedType,
      relatedId: record.relatedId,
      sentAt: record.sentAt,
      error: record.error,
      deletedAt: record.deletedAt,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    };
  }
}
