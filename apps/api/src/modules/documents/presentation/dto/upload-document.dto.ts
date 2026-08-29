import { IsNotEmpty, IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UploadDocumentDto {
  @ApiProperty({
    example: 'uuid-of-lease',
    description: 'Lease this document belongs to',
  })
  @IsUUID()
  @IsNotEmpty()
  leaseId!: string;

  @ApiProperty({
    type: 'string',
    format: 'binary',
    description: 'The file to upload (PDF, PNG, or JPEG; max 10 MB)',
  })
  file!: unknown;
}
