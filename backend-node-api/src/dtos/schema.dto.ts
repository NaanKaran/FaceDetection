import { IsString, IsNotEmpty, IsArray, ValidateNested, IsBoolean, IsOptional, IsEnum, IsNumber, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';

export class FieldDefinitionDto {
  @IsString()
  @IsNotEmpty()
  public name: string;

  @IsEnum(['string', 'number', 'boolean', 'date', 'email', 'image'])
  public type: 'string' | 'number' | 'boolean' | 'date' | 'email' | 'image';

  @IsBoolean()
  public required: boolean;

  @IsOptional()
  @IsBoolean()
  public unique?: boolean;

  @IsOptional()
  @IsNumber()
  @Min(0)
  public minLength?: number;

  @IsOptional()
  @IsNumber()
  @Min(1)
  public maxLength?: number;

  @IsOptional()
  @IsNumber()
  public min?: number;

  @IsOptional()
  @IsNumber()
  public max?: number;

  @IsOptional()
  @IsString()
  public pattern?: string;

  @IsOptional()
  public defaultValue?: any;
}

export class CreateSchemaDto {
  @IsString()
  @IsNotEmpty()
  public tenantId: string;

  @IsString()
  @IsNotEmpty()
  public schemaName: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => FieldDefinitionDto)
  public fields: FieldDefinitionDto[];

  @IsOptional()
  @IsNumber()
  @Min(1)
  public version?: number;

  @IsString()
  @IsNotEmpty()
  public createdBy: string;
}

export class UpdateSchemaDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  public schemaName?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => FieldDefinitionDto)
  public fields?: FieldDefinitionDto[];

  @IsOptional()
  @IsBoolean()
  public isActive?: boolean;
}

export class SchemaQueryDto {
  @IsOptional()
  @IsString()
  public tenantId?: string;

  @IsOptional()
  @IsString()
  public schemaName?: string;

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
}