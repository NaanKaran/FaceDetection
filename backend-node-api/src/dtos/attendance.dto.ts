import { IsString, IsEnum, IsArray, IsOptional, IsBoolean, IsNumber, IsDateString, ValidateNested, Min, Max } from 'class-validator';
import { Transform, Type } from 'class-transformer';

export class DetectionDataDto {
  @IsString()
  cameraId: string;

  @IsDateString()
  detectedAt: string;

  @IsNumber()
  @Min(0.0)
  @Max(1.0)
  confidence: number;

  @IsOptional()
  @IsString()
  faceId?: string;

  @IsOptional()
  @IsArray()
  @IsNumber({}, { each: true })
  bbox?: number[];

  @IsOptional()
  @IsString()
  image?: string; // Base64 encoded image
}

export class CreateAttendanceDto {
  @IsString()
  eventId: string;

  @IsString()
  userId: string;

  @IsString()
  @Transform(({ value }) => value.trim())
  userName: string;

  @IsOptional()
  @IsEnum(['present', 'absent', 'late', 'partial'])
  status?: 'present' | 'absent' | 'late' | 'partial' = 'absent';

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DetectionDataDto)
  detectionData?: DetectionDataDto[];

  @IsOptional()
  @IsBoolean()
  isManualOverride?: boolean = false;

  @IsOptional()
  @IsString()
  @Transform(({ value }) => value?.trim())
  manualOverrideReason?: string;

  @IsOptional()
  @IsString()
  @Transform(({ value }) => value?.trim())
  manualOverrideBy?: string;

  @IsOptional()
  @IsString()
  @Transform(({ value }) => value?.trim())
  notes?: string;
}

export class UpdateAttendanceDto {
  @IsOptional()
  @IsEnum(['present', 'absent', 'late', 'partial'])
  status?: 'present' | 'absent' | 'late' | 'partial';

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DetectionDataDto)
  detectionData?: DetectionDataDto[];

  @IsOptional()
  @IsBoolean()
  isManualOverride?: boolean;

  @IsOptional()
  @IsString()
  @Transform(({ value }) => value?.trim())
  manualOverrideReason?: string;

  @IsOptional()
  @IsString()
  @Transform(({ value }) => value?.trim())
  manualOverrideBy?: string;

  @IsOptional()
  @IsString()
  @Transform(({ value }) => value?.trim())
  notes?: string;
}

export class AttendanceQueryDto {
  @IsOptional()
  @IsString()
  eventId?: string;

  @IsOptional()
  @IsString()
  userId?: string;

  @IsOptional()
  @IsEnum(['present', 'absent', 'late', 'partial'])
  status?: 'present' | 'absent' | 'late' | 'partial';

  @IsOptional()
  @IsString()
  startDate?: string;

  @IsOptional()
  @IsString()
  endDate?: string;

  @IsOptional()
  @IsNumber()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(100)
  limit?: number = 10;
}

export class MarkAttendanceDto {
  @IsString()
  eventId: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DetectionDataDto)
  detectionData: DetectionDataDto[];
}

export class BulkUpdateAttendanceDto {
  @IsString()
  eventId: string;

  @IsArray()
  @IsString({ each: true })
  userIds: string[];

  @IsEnum(['present', 'absent', 'late', 'partial'])
  status: 'present' | 'absent' | 'late' | 'partial';

  @IsOptional()
  @IsString()
  @Transform(({ value }) => value?.trim())
  reason?: string;

  @IsString()
  updatedBy: string;
}