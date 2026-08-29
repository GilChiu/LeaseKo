import { ApiProperty } from '@nestjs/swagger';
import { Document } from '../../domain/entities/document.entity';

export class DocumentResponseDto {
  @ApiProperty({ example: 'uuid-v4-here' })
  id!: string;

  @ApiProperty({ example: 'org_2abc123xyz' })
  tenantId!: string;

  @ApiProperty({ example: 'uuid-of-lease' })
  leaseId!: string;

  @ApiProperty({ example: 'lease-agreement.pdf' })
  fileName!: string;

  @ApiProperty({ example: 'application/pdf' })
  mimeType!: string;

  @ApiProperty({ example: 245678, description: 'Size in bytes' })
  size!: number;

  @ApiProperty({ example: 'user_2abc123' })
  uploadedByUserId!: string;

  @ApiProperty({ example: '2026-07-01T12:00:00.000Z' })
  createdAt!: Date;

  @ApiProperty({ example: '2026-07-01T12:00:00.000Z' })
  updatedAt!: Date;

  static fromDomain(document: Document): DocumentResponseDto {
    const dto = new DocumentResponseDto();
    dto.id = document.id;
    dto.tenantId = document.tenantId;
    dto.leaseId = document.leaseId;
    dto.fileName = document.fileName;
    dto.mimeType = document.mimeType;
    dto.size = document.size;
    dto.uploadedByUserId = document.uploadedByUserId;
    dto.createdAt = document.createdAt;
    dto.updatedAt = document.updatedAt;
    return dto;
  }
}
