import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { SessionUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { AuthGuard } from '../auth/guards/auth.guard';
import {
  CreateScheduleItemDto,
  ToggleScheduleDto,
  UpdateScheduleItemDto,
  UpsertDayNoteDto,
} from './dto/schedule.dto';
import { ScheduleService } from './schedule.service';

@ApiTags('schedule')
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller('api/v1')
export class ScheduleController {
  constructor(private readonly scheduleService: ScheduleService) {}

  @Get('schedule')
  @ApiOperation({ summary: 'Get schedule items, completions, and daily notes' })
  findAll(@CurrentUser() user: SessionUser, @Query('dateKey') dateKey?: string) {
    return this.scheduleService.findAll(user.id, dateKey);
  }

  @Post('schedule')
  @ApiOperation({ summary: 'Create a schedule block' })
  create(@CurrentUser() user: SessionUser, @Body() dto: CreateScheduleItemDto) {
    return this.scheduleService.create(user.id, dto);
  }

  @Patch('schedule/:id')
  @ApiOperation({ summary: 'Update a schedule block' })
  update(
    @CurrentUser() user: SessionUser,
    @Param('id') id: string,
    @Body() dto: UpdateScheduleItemDto,
  ) {
    return this.scheduleService.update(user.id, id, dto);
  }

  @Delete('schedule/:id')
  @ApiOperation({ summary: 'Delete a schedule block' })
  remove(@CurrentUser() user: SessionUser, @Param('id') id: string) {
    return this.scheduleService.remove(user.id, id);
  }

  @Post('schedule/:id/toggle')
  @ApiOperation({ summary: 'Toggle schedule item completion with automatic linked-habit sync' })
  toggle(
    @CurrentUser() user: SessionUser,
    @Param('id') id: string,
    @Body() dto: ToggleScheduleDto,
  ) {
    return this.scheduleService.toggleCompletion(user.id, id, dto.dateKey);
  }

  @Put('notes/:dateKey')
  @ApiOperation({ summary: 'Save or clear a daily reflection note' })
  upsertNote(
    @CurrentUser() user: SessionUser,
    @Param('dateKey') dateKey: string,
    @Body() dto: UpsertDayNoteDto,
  ) {
    return this.scheduleService.upsertDayNote(user.id, dateKey, dto.content);
  }
}
