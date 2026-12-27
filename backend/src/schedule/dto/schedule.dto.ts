import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class CreateScheduleItemDto {
  @ApiProperty({ example: 'Deep work focus block' })
  @IsString()
  @MinLength(1)
  @MaxLength(160)
  title: string;

  @ApiPropertyOptional({ example: 'laptop' })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  emoji?: string;

  @ApiProperty({ example: '09:00' })
  @IsString()
  @Matches(/^\d{2}:\d{2}$/)
  startTime: string;

  @ApiProperty({ example: '12:00' })
  @IsString()
  @Matches(/^\d{2}:\d{2}$/)
  endTime: string;

  @ApiPropertyOptional({ enum: ['high', 'medium', 'low'] })
  @IsOptional()
  @IsIn(['high', 'medium', 'low'])
  priority?: string;

  @ApiPropertyOptional({ enum: ['daily', 'weekdays', 'weekends', 'once'] })
  @IsOptional()
  @IsIn(['daily', 'weekdays', 'weekends', 'once'])
  repeat?: string;

  @ApiPropertyOptional({ example: '2026-12-27' })
  @IsOptional()
  @IsString()
  @Matches(/^(\d{4}-\d{2}-\d{2})?$/)
  dateKey?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  habitId?: string;
}

export class UpdateScheduleItemDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(160)
  title?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(32)
  emoji?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Matches(/^\d{2}:\d{2}$/)
  startTime?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Matches(/^\d{2}:\d{2}$/)
  endTime?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsIn(['high', 'medium', 'low'])
  priority?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsIn(['daily', 'weekdays', 'weekends', 'once'])
  repeat?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Matches(/^(\d{4}-\d{2}-\d{2})?$/)
  dateKey?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  habitId?: string;
}

export class ToggleScheduleDto {
  @ApiProperty({ example: '2026-12-27' })
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  dateKey: string;
}

export class UpsertDayNoteDto {
  @ApiProperty({ example: 'Focus on morning routine and deep work.' })
  @IsString()
  @MaxLength(4000)
  content: string;
}
