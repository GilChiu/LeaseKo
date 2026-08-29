import { ApiProperty } from '@nestjs/swagger';
import { DocumentResponseDto } from './document-response.dto';
import { PagedDocuments } from '../../application/types/document-repository.types';

export class PaginatedDocumentsResponseDto {
  @ApiProperty({ type: [DocumentResponseDto] })
  items!: DocumentResponseDto[];

  @ApiProperty({ example: 42 })
  total!: number;

  @ApiProperty({ example: 1 })
  page!: number;

  @ApiProperty({ example: 20 })
  limit!: number;

  static fromDomain(
    result: PagedDocuments,
    page: number,
    limit: number,
  ): PaginatedDocumentsResponseDto {
    const dto = new PaginatedDocumentsResponseDto();
    dto.items = result.items.map((d) => DocumentResponseDto.fromDomain(d));
    dto.total = result.total;
    dto.page = page;
    dto.limit = limit;
    return dto;
  }
}
