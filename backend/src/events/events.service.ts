import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';
import type {
  CreateEventDto,
  EventContribution,
} from './dto/create-event.dto.js';
import { UpdateEventTaskDto } from './dto/update-event-task.dto.js';

@Injectable()
export class EventsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    return this.prisma.event.findMany({
      orderBy: { startsAt: 'asc' },
      include: {
        type: true,
        _count: { select: { participants: true } },
      },
    });
  }

  async findOne(id: string) {
    const event = await this.prisma.event.findUnique({
      where: { id },
      include: {
        type: true,
        _count: { select: { participants: true } },
        tasks: { orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] },
        participants: {
          include: {
            activist: {
              include: {
                user: {
                  select: {
                    id: true,
                    surname: true,
                    name: true,
                    patronymic: true,
                    tg: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!event) {
      throw new NotFoundException('Мероприятие не найдено');
    }

    return event;
  }

  async create(data: CreateEventDto) {
    const startsAt = new Date(data.startsAt);
    const endsAt = new Date(data.endsAt);

    if (endsAt <= startsAt) {
      throw new BadRequestException(
        'Время окончания должно быть позже начала',
      );
    }

    const participants = data.participants ?? [];
    const activistIds = participants.map(
      (participant) => participant.activistId,
    );

    if (new Set(activistIds).size !== activistIds.length) {
      throw new BadRequestException(
        'Активист добавлен в мероприятие несколько раз',
      );
    }

    if (activistIds.length > 0) {
      const activeActivists = await this.prisma.activist.findMany({
        where: {
          id: { in: activistIds },
          user: { status: 'ACTIVE' },
        },
        select: { id: true },
      });

      if (activeActivists.length !== activistIds.length) {
        throw new BadRequestException(
          'В составе есть неактивный или неизвестный активист',
        );
      }
    }

    return this.prisma.$transaction(async (tx) => {
      const event = await tx.event.create({
        data: {
          title: data.title.trim(),
          description: data.description?.trim() || null,
          location: data.location?.trim() || null,
          points: data.points,
          startsAt,
          endsAt,
          typeId: data.typeId,
          status: 'PREPARATION',
        },
      });

      if (data.tasks?.length) {
        await tx.eventTask.createMany({
          data: data.tasks.map((task, index) => ({
            eventId: event.id,
            title: task.title.trim(),
            dueAt: task.dueAt ? new Date(task.dueAt) : null,
            sortOrder: task.sortOrder ?? index,
          })),
        });
      }

      if (participants.length) {
        await tx.eventParticipant.createMany({
          data: participants.map((participant) => ({
            eventId: event.id,
            activistId: participant.activistId,
            isAuthor: participant.contribution === 'AUTHOR',
            isDistinguished: participant.contribution === 'DISTINGUISHED',
            eventRole: participant.eventRole?.trim() || null,
          })),
        });
      }

      return tx.event.findUniqueOrThrow({
        where: { id: event.id },
        include: {
          type: true,
          tasks: true,
          _count: { select: { participants: true } },
        },
      });
    });
  }

  async addTask(eventId: string, title: string, dueAt?: string) {
    const event = await this.prisma.event.findUnique({
      where: { id: eventId },
    });

    if (!event) {
      throw new NotFoundException('Мероприятие не найдено');
    }

    const lastTask = await this.prisma.eventTask.findFirst({
      where: { eventId },
      orderBy: { sortOrder: 'desc' },
      select: { sortOrder: true },
    });

    return this.prisma.eventTask.create({
      data: {
        eventId,
        title: title.trim(),
        dueAt: dueAt ? new Date(dueAt) : null,
        sortOrder: (lastTask?.sortOrder ?? -1) + 1,
      },
    });
  }

  async updateTask(
    eventId: string,
    taskId: string,
    data: UpdateEventTaskDto,
  ) {
    const updated = await this.prisma.eventTask.updateMany({
      where: { id: taskId, eventId },
      data: { status: data.status },
    });

    if (!updated.count) {
      throw new NotFoundException('Пункт плана не найден');
    }

    return this.prisma.eventTask.findUniqueOrThrow({
      where: { id: taskId },
    });
  }

  async deleteTask(eventId: string, taskId: string) {
    const deleted = await this.prisma.eventTask.deleteMany({
      where: { id: taskId, eventId },
    });

    if (!deleted.count) {
      throw new NotFoundException('Пункт плана не найден');
    }

    return { success: true };
  }

  async saveParticipant(
    eventId: string,
    activistId: string,
    contribution: EventContribution,
    eventRole?: string,
  ) {
    const [event, activist] = await Promise.all([
      this.prisma.event.findUnique({
        where: { id: eventId },
        select: { id: true },
      }),
      this.prisma.activist.findFirst({
        where: {
          id: activistId,
          user: { status: 'ACTIVE' },
        },
        select: { id: true },
      }),
    ]);

    if (!event) {
      throw new NotFoundException('Мероприятие не найдено');
    }

    if (!activist) {
      throw new NotFoundException('Активист не найден');
    }

    const flags = {
      isAuthor: contribution === 'AUTHOR',
      isDistinguished: contribution === 'DISTINGUISHED',
      eventRole: eventRole?.trim() || null,
    };

    return this.prisma.eventParticipant.upsert({
      where: {
        eventId_activistId: { eventId, activistId },
      },
      create: { eventId, activistId, ...flags },
      update: flags,
      include: {
        activist: {
          include: {
            user: {
              select: {
                id: true,
                surname: true,
                name: true,
                patronymic: true,
                tg: true,
              },
            },
          },
        },
      },
    });
  }

  async removeParticipant(eventId: string, activistId: string) {
    const deleted = await this.prisma.eventParticipant.deleteMany({
      where: { eventId, activistId },
    });

    if (!deleted.count) {
      throw new NotFoundException('Участник мероприятия не найден');
    }

    return { success: true };
  }

  async getTypes() {
    return this.prisma.eventType.findMany({
      orderBy: { name: 'asc' },
    });
  }
}