import { IsString, IsEnum, IsBoolean, IsOptional, IsNumber, IsObject, ValidateNested, Min, Max } from 'class-validator';
import { Transform, Type } from 'class-transformer';

export class CameraSettingsDto {
  @IsOptional()
  @IsString()
  resolution?: string = '1080p';

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(60)
  fps?: number = 30;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(100)
  quality?: number = 80;
}

export class CreateCameraDto {
  @IsString()
  @Transform(({ value }) => value.trim())
  name: string;

  @IsEnum(['webcam', 'rtsp', 'ip_camera'])
  type: 'webcam' | 'rtsp' | 'ip_camera';

  @IsString()
  connectionString: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean = true;

  @IsOptional()
  @IsString()
  @Transform(({ value }) => value?.trim())
  location?: string;

  @IsOptional()
  @IsString()
  @Transform(({ value }) => value?.trim())
  description?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => CameraSettingsDto)
  settings?: CameraSettingsDto;
}

export class UpdateCameraDto {
  @IsOptional()
  @IsString()
  @Transform(({ value }) => value?.trim())
  name?: string;

  @IsOptional()
  @IsEnum(['webcam', 'rtsp', 'ip_camera'])
  type?: 'webcam' | 'rtsp' | 'ip_camera';

  @IsOptional()
  @IsString()
  connectionString?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsString()
  @Transform(({ value }) => value?.trim())
  location?: string;

  @IsOptional()
  @IsString()
  @Transform(({ value }) => value?.trim())
  description?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => CameraSettingsDto)
  settings?: CameraSettingsDto;
}

export class CameraConnectionTestDto {
  @IsString()
  connectionString: string;

  @IsEnum(['webcam', 'rtsp', 'ip_camera'])
  type: 'webcam' | 'rtsp' | 'ip_camera';
}