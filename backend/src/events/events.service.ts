import {
  BadRequestException,
  Injectable,
  ForbiddenException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';

import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../database/prisma.service.js';

import type {
  CreateEventDto,
  EventContribution,
  SaveEventTypeRatingDto,
  SaveEventTypeDto,
} from './dto/create-event.dto.js';

import { UpdateEventTaskDto } from './dto/update-event-task.dto.js';

@Injectable()
export class EventsService {
  constructor(private readonly prisma: PrismaService) {}

  async getAccess(userId: string, db: Prisma.TransactionClient = this.prisma) {
    const activist = await db.activist.findUnique({
      where: { userId },
      select: { id: true },
    });

    return {
      activistId: activist?.id ?? null,
      canManage: true,
    };
  }

  private async requireManager(
    userId: string,
    db: Prisma.TransactionClient = this.prisma,
  ) {
    const access = await this.getAccess(userId, db);

    if (!access.canManage) {
      throw new ForbiddenException(
        'Нет права управления мероприятиями и рейтингом',
      );
    }

    return access;
  }

  private async requireActivist(userId: string) {
    const access = await this.getAccess(userId);

    if (!access.activistId && !access.canManage) {
      throw new ForbiddenException('Необходим статус активиста');
    }

    return access;
  }

  private async permissions(
    userId: string,
    eventId: string,
    db: Prisma.TransactionClient = this.prisma,
  ) {
    const access = await this.getAccess(userId, db);

    const participant = access.activistId
      ? await db.eventParticipant.findUnique({
          where: {
            eventId_activistId: {
              eventId,
              activistId: access.activistId,
            },
          },
          select: { isAuthor: true },
        })
      : null;

    return {
      canManage: access.canManage,
      canEditTasks: access.canManage || !!participant,
      canEditTeam: access.canManage || !!participant?.isAuthor,
    };
  }

  async assertCanEditTasks(userId: string, eventId: string) {
    if (!(await this.permissions(userId, eventId)).canEditTasks) {
      throw new ForbiddenException(
        'Изменять задачи могут участники мероприятия и управляющий',
      );
    }
  }

  async findPublic() {
    return this.prisma.event.findMany({
      orderBy: { startsAt: 'asc' },
      where: { status: { not: 'CANCELLED' } },

      select: {
        id: true,
        title: true,
        description: true,
        location: true,
        startsAt: true,
        endsAt: true,
      },
    });
  }

  async findAll(userId: string) {
    await this.requireActivist(userId);

    const events = await this.prisma.event.findMany({
      orderBy: { startsAt: 'asc' },

      include: {
        type: true,

        _count: {
          select: {
            participants: true,
            tasks: true,
          },
        },

        participants: {
          select: {
            isAuthor: true,
            isDistinguished: true,

            activist: {
              select: {
                user: {
                  select: {
                    surname: true,
                    name: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    return events.map(({ participants, ...event }) => ({
      ...event,

      teamSummary: {
        authors: participants
          .filter(p => p.isAuthor)
          .map(p =>
            [p.activist.user.surname, p.activist.user.name].join(' '),
          ),

        activeOrgs: participants.filter(
          p => !p.isAuthor && p.isDistinguished,
        ).length,

        orgs: participants.filter(
          p => !p.isAuthor && !p.isDistinguished,
        ).length,
      },
    }));
  }

  async findOne(id: string, userId: string) {
    await this.requireActivist(userId);

    const event = await this.prisma.event.findUnique({
      where: { id },

      include: {
        type: true,

        _count: {
          select: { participants: true },
        },

        tasks: {
          orderBy: [
            { sortOrder: 'asc' },
            { createdAt: 'asc' },
          ],
        },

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

    return {
      ...event,
      permissions: await this.permissions(userId, id),
    };
  }

  async create(data: CreateEventDto, userId: string) {
    const access = await this.getAccess(userId);

    if (!access.activistId) {
      throw new ForbiddenException('Сначала необходимо стать активистом');
    }

    const creatorId = access.activistId;

    if (
      !data.title.trim() ||
      !data.description.trim() ||
      !data.location.trim()
    ) {
      throw new BadRequestException(
        'Название, место и описание обязательны',
      );
    }

    const startsAt = new Date(data.startsAt);
    const endsAt = new Date(data.endsAt);

    if (
      !Number.isFinite(startsAt.getTime()) ||
      !Number.isFinite(endsAt.getTime()) ||
      endsAt <= startsAt
    ) {
      throw new BadRequestException(
        'Время окончания должно быть позже начала',
      );
    }

    const requested = data.participants ?? [];

    if (
      new Set(requested.map(p => p.activistId)).size !== requested.length
    ) {
      throw new BadRequestException('Активист добавлен несколько раз');
    }

    const participants = [
      ...requested.filter(p => p.activistId !== creatorId),

      {
        activistId: creatorId,
        contribution: 'AUTHOR' as const,
        eventRole: requested.find(
          p => p.activistId === creatorId,
        )?.eventRole,
      },
    ];

    if (
      !access.canManage &&
      participants.some(
        p => p.activistId !== creatorId && p.contribution === 'AUTHOR',
      )
    ) {
      throw new ForbiddenException(
        'Назначать других авторов может только управляющий',
      );
    }

    const activistIds = participants.map(p => p.activistId);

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

    return this.prisma.$transaction(async tx => {
      const type = await tx.eventType.findUnique({
        where: { id: data.typeId },
      });

      if (!type) {
        throw new NotFoundException('Тип мероприятия не найден');
      }

      if (type.archivedAt) {
        throw new BadRequestException(
          'Тип мероприятия находится в архиве',
        );
      }

      const event = await tx.event.create({
        data: {
          title: data.title.trim(),
          description: data.description?.trim() || null,
          location: data.location?.trim() || null,

          points: type.defaultPoints,
          orgPercent: type.orgPercent,
          activeOrgPercent: type.activeOrgPercent,
          authorPercent: type.authorPercent,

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
          data: participants.map(participant => ({
            eventId: event.id,
            activistId: participant.activistId,
            isAuthor: participant.contribution === 'AUTHOR',
            isDistinguished:
              participant.contribution === 'DISTINGUISHED',
            eventRole: participant.eventRole?.trim() || null,
          })),
        });
      }

      return tx.event.findUniqueOrThrow({
        where: { id: event.id },

        include: {
          type: true,
          tasks: true,

          _count: {
            select: { participants: true },
          },
        },
      });
    }, { isolationLevel: 'Serializable' });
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

      orderBy: {
        sortOrder: 'desc',
      },

      select: {
        sortOrder: true,
      },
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
      where: {
        id: taskId,
        eventId,
      },

      data: {
        status: data.status,
      },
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
      where: {
        id: taskId,
        eventId,
      },
    });

    if (!deleted.count) {
      throw new NotFoundException('Пункт плана не найден');
    }

    return { success: true };
  }

  private async assertTeamChange(
    db: Prisma.TransactionClient,
    userId: string,
    eventId: string,
    activistId: string,
    contribution?: EventContribution,
  ) {
    const event = await db.event.findUnique({
      where: { id: eventId },
    });

    if (!event) {
      throw new NotFoundException('Мероприятие не найдено');
    }

    if (event.ratingFinalizedAt || event.status === 'CANCELLED') {
      throw new ConflictException(
        'Состав закрыт после начисления рейтинга или отмены',
      );
    }

    const existing = await db.eventParticipant.findUnique({
      where: {
        eventId_activistId: {
          eventId,
          activistId,
        },
      },
    });

    const awardedCount = await db.eventParticipant.count({
      where: {
        eventId,

        OR: [
          { awardedPoints: { gt: 0 } },
          { awardedPoints: { lt: 0 } },
        ],
      },
    });

    if (awardedCount) {
      throw new ConflictException(
        'Участникам уже начислялись баллы',
      );
    }

    const permissions = await this.permissions(userId, eventId, db);

    if (!permissions.canEditTeam) {
      throw new ForbiddenException('Нет права менять состав');
    }

    if (
      !permissions.canManage &&
      (existing?.isAuthor || contribution === 'AUTHOR')
    ) {
      throw new ForbiddenException(
        'Изменять метку автора может только управляющий',
      );
    }
  }

  async saveParticipant(
    eventId: string,
    activistId: string,
    contribution: EventContribution,
    eventRole: string | undefined,
    userId: string,
  ) {
    return this.prisma.$transaction(async tx => {
      await this.assertTeamChange(
        tx,
        userId,
        eventId,
        activistId,
        contribution,
      );

      const activist = await tx.activist.findFirst({
        where: {
          id: activistId,
          user: { status: 'ACTIVE' },
        },

        select: { id: true },
      });

      if (!activist) {
        throw new NotFoundException('Активист не найден');
      }

      const flags = {
        isAuthor: contribution === 'AUTHOR',
        isDistinguished: contribution === 'DISTINGUISHED',
        eventRole: eventRole?.trim() || null,
      };

      return tx.eventParticipant.upsert({
        where: {
          eventId_activistId: {
            eventId,
            activistId,
          },
        },

        create: {
          eventId,
          activistId,
          ...flags,
        },

        update: flags,
      });
    }, { isolationLevel: 'Serializable' });
  }

  async removeParticipant(
    eventId: string,
    activistId: string,
    userId: string,
  ) {
    return this.prisma.$transaction(async tx => {
      await this.assertTeamChange(
        tx,
        userId,
        eventId,
        activistId,
      );

      const deleted = await tx.eventParticipant.deleteMany({
        where: {
          eventId,
          activistId,
        },
      });

      if (!deleted.count) {
        throw new NotFoundException(
          'Участник мероприятия не найден',
        );
      }

      return { success: true };
    }, { isolationLevel: 'Serializable' });
  }

  async getTypes(userId: string) {
    await this.requireActivist(userId);

    return this.prisma.eventType.findMany({
      where: {
        archivedAt: null,
      },

      orderBy: {
        name: 'asc',
      },
    });
  }

  async getManagedTypes(userId: string) {
    await this.requireManager(userId);

    return this.prisma.eventType.findMany({
      orderBy: {
        name: 'asc',
      },

      include: {
        _count: {
          select: { events: true },
        },
      },
    });
  }

  private typeData(data: SaveEventTypeDto) {
    const name = data.name.trim();

    if (!name) {
      throw new BadRequestException(
        'Введите название типа мероприятия',
      );
    }

    return {
      name,
      defaultPoints: data.defaultPoints,
      orgPercent: data.orgPercent,
      activeOrgPercent: data.activeOrgPercent,
      authorPercent: data.authorPercent,
    };
  }

  private handleTypeConflict(error: unknown): never {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      throw new ConflictException(
        'Тип с таким названием уже существует. Проверьте также архив.',
      );
    }

    throw error;
  }

  async createType(userId: string, data: SaveEventTypeDto) {
    await this.requireManager(userId);

    try {
      return await this.prisma.eventType.create({
        data: this.typeData(data),

        include: {
          _count: {
            select: { events: true },
          },
        },
      });
    } catch (error) {
      return this.handleTypeConflict(error);
    }
  }

  async updateType(
    userId: string,
    id: string,
    data: SaveEventTypeDto,
  ) {
    await this.requireManager(userId);

    try {
      const updated = await this.prisma.eventType.updateMany({
        where: {
          id,
          archivedAt: null,
        },

        data: this.typeData(data),
      });

      if (!updated.count) {
        throw new NotFoundException(
          'Активный тип мероприятия не найден',
        );
      }

      return this.prisma.eventType.findUniqueOrThrow({
        where: { id },

        include: {
          _count: {
            select: { events: true },
          },
        },
      });
    } catch (error) {
      return this.handleTypeConflict(error);
    }
  }

  async archiveType(userId: string, id: string) {
    await this.requireManager(userId);

    try {
      return await this.prisma.$transaction(async tx => {
        const type = await tx.eventType.findUnique({
          where: { id },

          include: {
            _count: {
              select: { events: true },
            },
          },
        });

        if (!type) {
          throw new NotFoundException(
            'Тип мероприятия не найден',
          );
        }

        // Если мероприятий нет, удаляем тип навсегда.
        if (type._count.events === 0) {
          await tx.eventType.delete({
            where: { id },
          });

          return {
            ...type,
            deleted: true,
          };
        }

        // Если тип уже находится в архиве, сохраняем его.
        if (type.archivedAt) {
          return {
            ...type,
            deleted: false,
          };
        }

        // Если мероприятия существуют, сохраняем тип для истории.
        const archived = await tx.eventType.update({
          where: { id },

          data: {
            archivedAt: new Date(),
          },

          include: {
            _count: {
              select: { events: true },
            },
          },
        });

        return {
          ...archived,
          deleted: false,
        };
      }, { isolationLevel: 'Serializable' });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        (error.code === 'P2034' || error.code === 'P2003')
      ) {
        throw new ConflictException(
          'Данные типа изменились. Обновите страницу и повторите удаление.',
        );
      }

      throw error;
    }
  }

  async restoreType(userId: string, id: string) {
    await this.requireManager(userId);

    const updated = await this.prisma.eventType.updateMany({
      where: {
        id,
        archivedAt: { not: null },
      },

      data: {
        archivedAt: null,
      },
    });

    if (!updated.count) {
      throw new NotFoundException(
        'Архивный тип мероприятия не найден',
      );
    }

    return this.prisma.eventType.findUniqueOrThrow({
      where: { id },

      include: {
        _count: {
          select: { events: true },
        },
      },
    });
  }

  async saveTypeRating(
    userId: string,
    id: string,
    data: SaveEventTypeRatingDto,
  ) {
    await this.requireManager(userId);

    const updated = await this.prisma.eventType.updateMany({
      where: {
        id,
        archivedAt: null,
      },

      data: {
        defaultPoints: data.defaultPoints,
        orgPercent: data.orgPercent,
        activeOrgPercent: data.activeOrgPercent,
        authorPercent: data.authorPercent,
      },
    });

    if (!updated.count) {
      throw new NotFoundException(
        'Тип мероприятия не найден',
      );
    }

    return this.prisma.eventType.findUniqueOrThrow({
      where: { id },
    });
  }

  async updatePoints(
    userId: string,
    id: string,
    points: number,
  ) {
    return this.prisma.$transaction(async tx => {
      await this.requireManager(userId, tx);

      const event = await tx.event.findUnique({
        where: { id },
      });

      if (!event) {
        throw new NotFoundException('Мероприятие не найдено');
      }

      if (event.ratingFinalizedAt || event.status === 'CANCELLED') {
        throw new ConflictException(
          'Баллы этого мероприятия закрыты',
        );
      }

      const awardedCount = await tx.eventParticipant.count({
        where: {
          eventId: id,

          OR: [
            { awardedPoints: { gt: 0 } },
            { awardedPoints: { lt: 0 } },
          ],
        },
      });

      if (awardedCount) {
        throw new ConflictException(
          'Участникам уже начислялись баллы',
        );
      }

      return tx.event.update({
        where: { id },
        data: { points },
      });
    }, { isolationLevel: 'Serializable' });
  }

  async finalizeRating(userId: string, id: string) {
    return this.prisma.$transaction(async tx => {
      await this.requireManager(userId, tx);

      const event = await tx.event.findUnique({
        where: { id },

        include: {
          participants: true,
        },
      });

      if (!event) {
        throw new NotFoundException('Мероприятие не найдено');
      }

      if (event.ratingFinalizedAt) {
        throw new ConflictException(
          'Рейтинг уже начислен',
        );
      }

      if (
        event.status === 'CANCELLED' ||
        event.endsAt > new Date()
      ) {
        throw new BadRequestException(
          'Начислить рейтинг можно только после окончания мероприятия',
        );
      }

      if (!event.participants.length) {
        throw new BadRequestException('Нет участников');
      }

      if (
        event.participants.some(
          p => (p.awardedPoints ?? 0) !== 0,
        )
      ) {
        throw new ConflictException(
          'Найдены прежние начисления. Повторное начисление заблокировано',
        );
      }

      const finalized = await tx.event.updateMany({
        where: {
          id,
          ratingFinalizedAt: null,
        },

        data: {
          ratingFinalizedAt: new Date(),
          status: 'COMPLETED',
        },
      });

      if (!finalized.count) {
        throw new ConflictException('Рейтинг уже начислен');
      }

      for (const participant of event.participants) {
        const percent = participant.isAuthor
          ? event.authorPercent
          : participant.isDistinguished
            ? event.activeOrgPercent
            : event.orgPercent;

        const points =
          Math.sign(event.points) *
          Math.round(Math.abs(event.points) * percent / 100);

        await tx.eventParticipant.update({
          where: {
            eventId_activistId: {
              eventId: id,
              activistId: participant.activistId,
            },
          },

          data: {
            awardedPoints: points,
          },
        });

        await tx.activist.update({
          where: {
            id: participant.activistId,
          },

          data: {
            rating: {
              increment: points,
            },
          },
        });
      }

      return tx.event.findUniqueOrThrow({
        where: { id },
      });
    }, { isolationLevel: 'Serializable' });
  }
}