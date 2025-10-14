import { IsString, IsNotEmpty, IsOptional, IsEnum, IsNumber, Min, Max } from 'class-validator';

export class ImportBatchQueryDto {
  @IsOptional()
  @IsString()
  public tenantId?: string;

  @IsOptional()
  @IsString()
  public schemaId?: string;

  @IsOptional()
  @IsEnum(['processing', 'completed', 'failed', 'cancelled'])
  public status?: 'processing' | 'completed' | 'failed' | 'cancelled';

  @IsOptional()
  @IsString()
  public createdBy?: string;

  @IsOptional()
  @IsNumber()
  @Min(1)
  public page?: number = 1;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(100)
  public limit?: number = 10;
}

export class UpdateImportBatchDto {
  @IsOptional()
  @IsEnum(['processing', 'completed', 'failed', 'cancelled'])
  public status?: 'processing' | 'completed' | 'failed' | 'cancelled';

  @IsOptional()
  @IsNumber()
  @Min(0)
  public totalRecords?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  public successfulRecords?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  public failedRecords?: number;
}