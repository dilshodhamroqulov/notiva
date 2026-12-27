import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { SessionUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { AuthGuard } from '../auth/guards/auth.guard';
import { CreateHabitDto, ToggleHabitDto, UpdateHabitDto } from './dto/habit.dto';
import { HabitsService } from './habits.service';

@ApiTags('habits')
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller('api/v1/habits')
export class HabitsController {
  constructor(private readonly habitsService: HabitsService) {}

  @Get()
  @ApiOperation({ summary: 'List user habits and completions (optionally filtered by month)' })
  findAll(
    @CurrentUser() user: SessionUser,
    @Query('year') year?: string,
    @Query('month') month?: string,
  ) {
    const parsedYear = year !== undefined ? Number(year) : undefined;
    const parsedMonth = month !== undefined ? Number(month) : undefined;
    return this.habitsService.findAll(
      user.id,
      Number.isFinite(parsedYear) ? parsedYear : undefined,
      Number.isFinite(parsedMonth) ? parsedMonth : undefined,
    );
  }

  @Post()
  @ApiOperation({ summary: 'Create a new habit (optionally mirrored to Daily Schedule)' })
  create(@CurrentUser() user: SessionUser, @Body() dto: CreateHabitDto) {
    return this.habitsService.create(user.id, dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update an existing habit' })
  update(
    @CurrentUser() user: SessionUser,
    @Param('id') id: string,
    @Body() dto: UpdateHabitDto,
  ) {
    return this.habitsService.update(user.id, id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a habit and its completions' })
  remove(@CurrentUser() user: SessionUser, @Param('id') id: string) {
    return this.habitsService.remove(user.id, id);
  }

  @Post(':id/toggle')
  @ApiOperation({ summary: 'Atomically toggle habit completion for a date with schedule sync' })
  toggle(
    @CurrentUser() user: SessionUser,
    @Param('id') id: string,
    @Body() dto: ToggleHabitDto,
  ) {
    return this.habitsService.toggleCompletion(user.id, id, dto.dateKey);
  }
}
