import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreateHabitDto {
  @ApiProperty({ example: '30 min morning run' })
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name: string;

  @ApiPropertyOptional({ example: 'run' })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  emoji?: string;

  @ApiPropertyOptional({ example: 24, minimum: 1, maximum: 31 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(31)
  goal?: number;

  @ApiPropertyOptional({ enum: ['morning', 'afternoon', 'evening'] })
  @IsOptional()
  @IsIn(['morning', 'afternoon', 'evening'])
  timeSlot?: string;

  @ApiPropertyOptional({ example: '06:30' })
  @IsOptional()
  @IsString()
  @Matches(/^(\d{2}:\d{2})?$/)
  startTime?: string;

  @ApiPropertyOptional({ example: '07:05' })
  @IsOptional()
  @IsString()
  @Matches(/^(\d{2}:\d{2})?$/)
  endTime?: string;

  @ApiPropertyOptional({ enum: ['health', 'sport', 'study', 'work', 'mind', 'other'] })
  @IsOptional()
  @IsIn(['health', 'sport', 'study', 'work', 'mind', 'other'])
  category?: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  syncToSchedule?: boolean;
}

export class UpdateHabitDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(32)
  emoji?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(31)
  goal?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsIn(['morning', 'afternoon', 'evening'])
  timeSlot?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Matches(/^(\d{2}:\d{2})?$/)
  startTime?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Matches(/^(\d{2}:\d{2})?$/)
  endTime?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsIn(['health', 'sport', 'study', 'work', 'mind', 'other'])
  category?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  syncToSchedule?: boolean;
}

export class ToggleHabitDto {
  @ApiProperty({ example: '2026-12-27' })
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  dateKey: string;
}
