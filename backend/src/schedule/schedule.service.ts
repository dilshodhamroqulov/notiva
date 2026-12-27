import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { CreateScheduleItemDto, UpdateScheduleItemDto } from './dto/schedule.dto';

@Injectable()
export class ScheduleService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  private async invalidateAnalytics(userId: string): Promise<void> {
    await this.redis.delByPrefix(`analytics:${userId}:`);
  }

  async findAll(userId: string, dateKey?: string) {
    const items = await this.prisma.scheduleItem.findMany({
      where: { userId },
      orderBy: { startTime: 'asc' },
    });

    const completionsRows = await this.prisma.scheduleCompletion.findMany({
      where: {
        userId,
        ...(dateKey ? { dateKey } : {}),
      },
      select: { scheduleItemId: true, dateKey: true },
    });

    const scheduleDone: Record<string, Record<string, boolean>> = {};
    for (const row of completionsRows) {
      if (!scheduleDone[row.dateKey]) scheduleDone[row.dateKey] = {};
      scheduleDone[row.dateKey][row.scheduleItemId] = true;
    }

    const notesRows = await this.prisma.dayNote.findMany({
      where: {
        userId,
        ...(dateKey ? { dateKey } : {}),
      },
    });
    const dayNotes: Record<string, string> = {};
    for (const n of notesRows) {
      dayNotes[n.dateKey] = n.content;
    }

    return { scheduleItems: items, scheduleDone, dayNotes };
  }

  async create(userId: string, dto: CreateScheduleItemDto) {
    const item = await this.prisma.$transaction(async (tx) => {
      const created = await tx.scheduleItem.create({
        data: {
          userId,
          title: dto.title.trim(),
          emoji: dto.emoji || 'pin',
          startTime: dto.startTime,
          endTime: dto.endTime,
          priority: dto.priority || 'medium',
          repeat: dto.repeat || 'daily',
          dateKey: dto.repeat === 'once' ? dto.dateKey || '' : '',
          habitId: dto.habitId || null,
        },
      });
      await tx.user.update({
        where: { id: userId },
        data: { hasCreatedFirstItem: true },
      });
      return created;
    });

    await this.invalidateAnalytics(userId);
    return item;
  }

  async update(userId: string, id: string, dto: UpdateScheduleItemDto) {
    const existing = await this.prisma.scheduleItem.findFirst({ where: { id, userId } });
    if (!existing) throw new NotFoundException('Schedule item not found');

    const repeat = dto.repeat ?? existing.repeat;
    const updated = await this.prisma.scheduleItem.update({
      where: { id },
      data: {
        title: dto.title !== undefined ? dto.title.trim() : existing.title,
        emoji: dto.emoji ?? existing.emoji,
        startTime: dto.startTime ?? existing.startTime,
        endTime: dto.endTime ?? existing.endTime,
        priority: dto.priority ?? existing.priority,
        repeat,
        dateKey: repeat === 'once' ? (dto.dateKey ?? existing.dateKey) : '',
        habitId: dto.habitId !== undefined ? dto.habitId || null : existing.habitId,
      },
    });

    await this.invalidateAnalytics(userId);
    return updated;
  }

  async remove(userId: string, id: string) {
    const existing = await this.prisma.scheduleItem.findFirst({ where: { id, userId } });
    if (!existing) throw new NotFoundException('Schedule item not found');

    await this.prisma.scheduleItem.delete({ where: { id } });
    await this.invalidateAnalytics(userId);
    return { ok: true, id };
  }

  async toggleCompletion(userId: string, scheduleItemId: string, dateKey: string) {
    const item = await this.prisma.scheduleItem.findFirst({
      where: { id: scheduleItemId, userId },
    });
    if (!item) throw new NotFoundException('Schedule item not found');

    const result = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.scheduleCompletion.findUnique({
        where: { scheduleItemId_dateKey: { scheduleItemId, dateKey } },
      });

      const done = !existing;
      if (done) {
        await tx.scheduleCompletion.create({ data: { scheduleItemId, userId, dateKey } });
      } else {
        await tx.scheduleCompletion.delete({
          where: { scheduleItemId_dateKey: { scheduleItemId, dateKey } },
        });
      }

      let syncedHabit = false;
      if (item.habitId) {
        if (done) {
          await tx.habitCompletion.upsert({
            where: { habitId_dateKey: { habitId: item.habitId, dateKey } },
            create: { habitId: item.habitId, userId, dateKey },
            update: {},
          });
          syncedHabit = true;
        } else {
          await tx.habitCompletion.deleteMany({
            where: { habitId: item.habitId, dateKey },
          });
        }
      }

      return { scheduleItemId, dateKey, done, syncedHabit };
    });

    await this.invalidateAnalytics(userId);
    return result;
  }

  async upsertDayNote(userId: string, dateKey: string, content: string) {
    const trimmed = content.trim();
    if (!trimmed) {
      await this.prisma.dayNote.deleteMany({ where: { userId, dateKey } });
      return { dateKey, content: '' };
    }
    return this.prisma.dayNote.upsert({
      where: { userId_dateKey: { userId, dateKey } },
      create: { userId, dateKey, content: trimmed },
      update: { content: trimmed },
    });
  }
}
