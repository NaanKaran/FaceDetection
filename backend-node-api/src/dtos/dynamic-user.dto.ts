import { IsString, IsNotEmpty, IsObject, IsOptional, IsBoolean, IsNumber, Min, Max } from 'class-validator';

export class CreateDynamicUserDto {
  @IsString()
  @IsNotEmpty()
  public tenantId: string;

  @IsString()
  @IsNotEmpty()
  public schemaId: string;

  @IsObject()
  public userData: Record<string, any>;

  @IsOptional()
  @IsString()
  public importBatch?: string;
}

export class UpdateDynamicUserDto {
  @IsOptional()
  @IsObject()
  public userData?: Record<string, any>;

  @IsOptional()
  @IsBoolean()
  public isActive?: boolean;
}

export class DynamicUserQueryDto {
  @IsOptional()
  @IsString()
  public tenantId?: string;

  @IsOptional()
  @IsString()
  public schemaId?: string;

  @IsOptional()
  @IsString()
  public importBatch?: string;

  @IsOptional()
  @IsBoolean()
  public isActive?: boolean;

  @IsOptional()
  @IsNumber()
  @Min(1)
  public page?: number = 1;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(100)
  public limit?: number = 10;

  @IsOptional()
  @IsString()
  public search?: string;

  @IsOptional()
  @IsString()
  public sortBy?: string;

  @IsOptional()
  @IsString()
  public sortOrder?: 'asc' | 'desc' = 'desc';
}

export class BulkCreateDynamicUserDto {
  @IsString()
  @IsNotEmpty()
  public tenantId: string;

  @IsString()
  @IsNotEmpty()
  public schemaId: string;

  @IsString()
  @IsNotEmpty()
  public fileName: string;

  @IsString()
  @IsNotEmpty()
  public createdBy: string;
}