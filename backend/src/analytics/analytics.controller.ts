import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { SessionUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { AuthGuard } from '../auth/guards/auth.guard';
import { AnalyticsService } from './analytics.service';

@ApiTags('analytics')
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller('api/v1/analytics')
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get('monthly')
  @ApiOperation({ summary: 'Get Redis-cached monthly habit, weekday peak, and streak analytics' })
  monthly(
    @CurrentUser() user: SessionUser,
    @Query('year') yearStr?: string,
    @Query('month') monthStr?: string,
  ) {
    const now = new Date();
    const year = yearStr !== undefined && Number.isFinite(Number(yearStr))
      ? Number(yearStr)
      : now.getFullYear();
    const month = monthStr !== undefined && Number.isFinite(Number(monthStr))
      ? Math.max(0, Math.min(11, Number(monthStr)))
      : now.getMonth();

    return this.analyticsService.getMonthlyAnalytics(user.id, year, month);
  }
}
