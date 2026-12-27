import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { CreateHabitDto, UpdateHabitDto } from './dto/habit.dto';

@Injectable()
export class HabitsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  private async invalidateAnalytics(userId: string): Promise<void> {
    await this.redis.delByPrefix(`analytics:${userId}:`);
  }

  async findAll(userId: string, year?: number, month?: number) {
    const habits = await this.prisma.habit.findMany({
      where: { userId },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });

    let datePrefix: string | undefined;
    if (year !== undefined && month !== undefined) {
      datePrefix = `${year}-${String(month + 1).padStart(2, '0')}-`;
    }

    const completionsRows = await this.prisma.habitCompletion.findMany({
      where: {
        userId,
        ...(datePrefix ? { dateKey: { startsWith: datePrefix } } : {}),
      },
      select: { habitId: true, dateKey: true },
    });

    const completions: Record<string, Record<string, boolean>> = {};
    for (const row of completionsRows) {
      if (!completions[row.habitId]) completions[row.habitId] = {};
      completions[row.habitId][row.dateKey] = true;
    }

    return { habits, completions };
  }

  async create(userId: string, dto: CreateHabitDto) {
    const count = await this.prisma.habit.count({ where: { userId } });
    const startTime = (dto.startTime || '').trim();
    const endTime = (dto.endTime || '').trim();

    const habit = await this.prisma.$transaction(async (tx) => {
      const created = await tx.habit.create({
        data: {
          userId,
          name: dto.name.trim(),
          emoji: dto.emoji || 'star',
          goal: dto.goal ?? 30,
          timeSlot: dto.timeSlot || 'morning',
          startTime,
          endTime,
          category: dto.category || 'other',
          sortOrder: count,
        },
      });

      await tx.user.update({
        where: { id: userId },
        data: { hasCreatedFirstItem: true },
      });

      if (dto.syncToSchedule && startTime) {
        await tx.scheduleItem.create({
          data: {
            userId,
            emoji: created.emoji,
            title: created.name,
            startTime,
            endTime: endTime || startTime,
            priority: 'medium',
            repeat: 'daily',
            dateKey: '',
            habitId: created.id,
          },
        });
      }

      return created;
    });

    await this.invalidateAnalytics(userId);
    return habit;
  }

  async update(userId: string, id: string, dto: UpdateHabitDto) {
    const existing = await this.prisma.habit.findFirst({ where: { id, userId } });
    if (!existing) throw new NotFoundException('Habit not found');

    const nextName = dto.name !== undefined ? dto.name.trim() : existing.name;
    const nextEmoji = dto.emoji ?? existing.emoji;
    const nextStart = dto.startTime !== undefined ? dto.startTime.trim() : existing.startTime;
    const nextEnd = dto.endTime !== undefined ? dto.endTime.trim() : existing.endTime;

    const updated = await this.prisma.$transaction(async (tx) => {
      const h = await tx.habit.update({
        where: { id },
        data: {
          name: nextName,
          emoji: nextEmoji,
          goal: dto.goal ?? existing.goal,
          timeSlot: dto.timeSlot ?? existing.timeSlot,
          startTime: nextStart,
          endTime: nextEnd,
          category: dto.category ?? existing.category,
        },
      });

      const linked = await tx.scheduleItem.findFirst({ where: { userId, habitId: id } });
      if (linked && nextStart) {
        await tx.scheduleItem.update({
          where: { id: linked.id },
          data: {
            title: nextName,
            emoji: nextEmoji,
            startTime: nextStart,
            endTime: nextEnd || nextStart,
          },
        });
      } else if (!linked && dto.syncToSchedule && nextStart) {
        await tx.scheduleItem.create({
          data: {
            userId,
            emoji: nextEmoji,
            title: nextName,
            startTime: nextStart,
            endTime: nextEnd || nextStart,
            priority: 'medium',
            repeat: 'daily',
            dateKey: '',
            habitId: id,
          },
        });
      }

      return h;
    });

    await this.invalidateAnalytics(userId);
    return updated;
  }

  async remove(userId: string, id: string) {
    const existing = await this.prisma.habit.findFirst({ where: { id, userId } });
    if (!existing) throw new NotFoundException('Habit not found');

    await this.prisma.habit.delete({ where: { id } });
    await this.invalidateAnalytics(userId);
    return { ok: true, id };
  }

  async toggleCompletion(userId: string, habitId: string, dateKey: string) {
    const habit = await this.prisma.habit.findFirst({ where: { id: habitId, userId } });
    if (!habit) throw new NotFoundException('Habit not found');

    const result = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.habitCompletion.findUnique({
        where: { habitId_dateKey: { habitId, dateKey } },
      });

      const done = !existing;
      if (done) {
        await tx.habitCompletion.create({ data: { habitId, userId, dateKey } });
      } else {
        await tx.habitCompletion.delete({ where: { habitId_dateKey: { habitId, dateKey } } });
      }

      // Two-way sync with linked schedule items
      const linkedItems = await tx.scheduleItem.findMany({
        where: { userId, habitId },
        select: { id: true },
      });

      for (const item of linkedItems) {
        if (done) {
          await tx.scheduleCompletion.upsert({
            where: { scheduleItemId_dateKey: { scheduleItemId: item.id, dateKey } },
            create: { scheduleItemId: item.id, userId, dateKey },
            update: {},
          });
        } else {
          await tx.scheduleCompletion.deleteMany({
            where: { scheduleItemId: item.id, dateKey },
          });
        }
      }

      return { habitId, dateKey, done, syncedScheduleCount: linkedItems.length };
    });

    await this.invalidateAnalytics(userId);
    return result;
  }
}
