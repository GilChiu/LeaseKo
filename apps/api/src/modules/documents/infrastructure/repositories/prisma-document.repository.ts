import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { tenantFilter } from '../../../../common/utils/tenant-filter.util';
import { DocumentRepository } from '../../application/repositories/document.repository';
import { Document } from '../../domain/entities/document.entity';
import {
  CreateDocumentInput,
  FindPagedByTenantContactOptions,
  FindPagedByTenantOptions,
  PagedDocuments,
} from '../../application/types/document-repository.types';

type PrismaDocument = Prisma.DocumentGetPayload<object>;

@Injectable()
export class PrismaDocumentRepository implements DocumentRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(input: CreateDocumentInput): Promise<Document> {
    const record = await this.prisma.document.create({
      data: {
        tenantId: input.tenantId,
        leaseId: input.leaseId,
        fileName: input.fileName,
        mimeType: input.mimeType,
        size: input.size,
        storageKey: input.storageKey,
        uploadedByUserId: input.uploadedByUserId,
      },
    });
    return this.toEntity(record);
  }

  async findById(id: string, tenantId: string): Promise<Document | null> {
    const record = await this.prisma.document.findFirst({
      where: { id, ...tenantFilter(tenantId), deletedAt: null },
    });
    return record ? this.toEntity(record) : null;
  }

  async findPagedByTenant(
    tenantId: string,
    { page, limit, leaseId }: FindPagedByTenantOptions,
  ): Promise<PagedDocuments> {
    const skip = (page - 1) * limit;
    const where = {
      ...tenantFilter(tenantId),
      deletedAt: null,
      ...(leaseId ? { leaseId } : {}),
    };

    const [records, total] = await this.prisma.$transaction([
      this.prisma.document.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.document.count({ where }),
    ]);

    return { items: records.map((r) => this.toEntity(r)), total };
  }

  async findPagedByLeaseTenantContact(
    tenantId: string,
    tenantContactId: string,
    { page, limit }: FindPagedByTenantContactOptions,
  ): Promise<PagedDocuments> {
    const skip = (page - 1) * limit;
    const where = {
      ...tenantFilter(tenantId),
      deletedAt: null,
      lease: { tenantContactId },
    };

    const [records, total] = await this.prisma.$transaction([
      this.prisma.document.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.document.count({ where }),
    ]);

    return { items: records.map((r) => this.toEntity(r)), total };
  }

  async sumSizeByTenant(tenantId: string): Promise<number> {
    const result = await this.prisma.document.aggregate({
      where: { ...tenantFilter(tenantId), deletedAt: null },
      _sum: { size: true },
    });
    // _sum.size is null when the tenant has no matching documents.
    return result._sum.size ?? 0;
  }

  async softDelete(id: string, tenantId: string): Promise<Document | null> {
    const record = await this.prisma.document.findFirst({
      where: { id, ...tenantFilter(tenantId), deletedAt: null },
    });
    if (!record) return null;

    const updated = await this.prisma.document.update({
      where: { id },
      data: { deletedAt: new Date() },
    });

    return this.toEntity(updated);
  }

  private toEntity(record: PrismaDocument): Document {
    return {
      id: record.id,
      tenantId: record.tenantId,
      leaseId: record.leaseId,
      fileName: record.fileName,
      mimeType: record.mimeType,
      size: record.size,
      storageKey: record.storageKey,
      uploadedByUserId: record.uploadedByUserId,
      deletedAt: record.deletedAt,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    };
  }
}
