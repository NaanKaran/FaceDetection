import { IsString, IsEnum, IsArray, IsOptional, IsBoolean, IsNumber, IsDateString, ValidateNested, Min, Max } from 'class-validator';
import { Transform, Type } from 'class-transformer';

export class EventSettingsDto {
  @IsOptional()
  @IsBoolean()
  autoMarkAttendance?: boolean = true;

  @IsOptional()
  @IsNumber()
  @Min(0.1)
  @Max(1.0)
  requireMinConfidence?: number = 0.7;

  @IsOptional()
  @IsBoolean()
  allowLateJoin?: boolean = true;

  @IsOptional()
  @IsNumber()
  @Min(0)
  maxLateJoinMinutes?: number = 15;

  @IsOptional()
  @IsBoolean()
  notifyAbsent?: boolean = false;
}

export class CreateEventDto {
  @IsString()
  @Transform(({ value }) => value.trim())
  name: string;

  @IsOptional()
  @IsString()
  @Transform(({ value }) => value?.trim())
  description?: string;

  @IsEnum(['attendance', 'meeting', 'training', 'conference'])
  type: 'attendance' | 'meeting' | 'training' | 'conference';

  @IsDateString()
  startTime: string;

  @IsDateString()
  endTime: string;

  @IsArray()
  @IsString({ each: true })
  assignedUsers: string[];

  @IsArray()
  @IsString({ each: true })
  assignedCameras: string[];

  @IsOptional()
  @IsString()
  @Transform(({ value }) => value?.trim())
  location?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => EventSettingsDto)
  settings?: EventSettingsDto;

  @IsString()
  createdBy: string;
}

export class UpdateEventDto {
  @IsOptional()
  @IsString()
  @Transform(({ value }) => value?.trim())
  name?: string;

  @IsOptional()
  @IsString()
  @Transform(({ value }) => value?.trim())
  description?: string;

  @IsOptional()
  @IsEnum(['attendance', 'meeting', 'training', 'conference'])
  type?: 'attendance' | 'meeting' | 'training' | 'conference';

  @IsOptional()
  @IsEnum(['scheduled', 'active', 'completed', 'cancelled'])
  status?: 'scheduled' | 'active' | 'completed' | 'cancelled';

  @IsOptional()
  @IsDateString()
  startTime?: string;

  @IsOptional()
  @IsDateString()
  endTime?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  assignedUsers?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  assignedCameras?: string[];

  @IsOptional()
  @IsString()
  @Transform(({ value }) => value?.trim())
  location?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => EventSettingsDto)
  settings?: EventSettingsDto;
}

export class EventQueryDto {
  @IsOptional()
  @IsEnum(['scheduled', 'active', 'completed', 'cancelled'])
  status?: 'scheduled' | 'active' | 'completed' | 'cancelled';

  @IsOptional()
  @IsEnum(['attendance', 'meeting', 'training', 'conference'])
  type?: 'attendance' | 'meeting' | 'training' | 'conference';

  @IsOptional()
  @IsString()
  createdBy?: string;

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