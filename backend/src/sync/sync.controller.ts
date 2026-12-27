import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { SessionUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { AuthGuard } from '../auth/guards/auth.guard';
import { SyncService, WorkspacePayload } from './sync.service';

@ApiTags('sync')
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller('api/user')
export class SyncController {
  constructor(private readonly syncService: SyncService) {}

  @Get('data')
  @ApiOperation({ summary: 'Download full user workspace snapshot (backward-compatible with native apps)' })
  getData(@CurrentUser() user: SessionUser) {
    return this.syncService.getWorkspace(user.id);
  }

  @Post('data')
  @ApiOperation({ summary: 'Upload full user workspace snapshot atomically into PostgreSQL' })
  saveData(@CurrentUser() user: SessionUser, @Body() payload: WorkspacePayload) {
    return this.syncService.saveWorkspace(user.id, payload);
  }
}
