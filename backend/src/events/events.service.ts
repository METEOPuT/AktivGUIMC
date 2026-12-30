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

  // Транзакция с защитой от одновременного изменения рейтинга.
  private async ratingTransaction<T>(
    action: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.prisma.$transaction(action, {
          isolationLevel: 'Serializable',
        });
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2034'
        ) {
          if (attempt < 2) continue;

          throw new ConflictException(
            'Рейтинг изменился одновременно с другим запросом. Повторите операцию.',
          );
        }

        throw error;
      }
    }
  }

  // Расчёт баллов с учётом метки активиста.
  private calculateAward(
    event: {
      points: number;
      orgPercent: number;
      activeOrgPercent: number;
      authorPercent: number;
    },
    member: {
      isAuthor: boolean;
      isDistinguished: boolean;
    },
  ): number {
    const percent = member.isAuthor
      ? event.authorPercent
      : member.isDistinguished
        ? event.activeOrgPercent
        : event.orgPercent;

    const rounded = Math.round(
      Math.abs(event.points) * percent / 100,
    );

    return rounded === 0
      ? 0
      : Math.sign(event.points) * rounded;
  }

  // Изменяем общий рейтинг только на разницу.
  private async adjustRating(
    tx: Prisma.TransactionClient,
    activistId: string,
    previous: number,
    next: number,
  ) {
    const delta = next - previous;

    if (delta !== 0) {
      await tx.activist.update({
        where: {
          id: activistId,
        },

        data: {
          rating: {
            increment: delta,
          },
        },
      });
    }
  }

  // Перерасчёт баллов всех участников мероприятия.
  private async recalculateAwards(
    tx: Prisma.TransactionClient,
    event: {
      id: string;
      points: number;
      orgPercent: number;
      activeOrgPercent: number;
      authorPercent: number;
    },
  ) {
    const participants = await tx.eventParticipant.findMany({
      where: {
        eventId: event.id,
      },

      orderBy: {
        activistId: 'asc',
      },
    });

    for (const participant of participants) {
      const previous = participant.awardedPoints ?? 0;
      const next = this.calculateAward(event, participant);

      if (participant.awardedPoints !== next) {
        await tx.eventParticipant.update({
          where: {
            eventId_activistId: {
              eventId: event.id,
              activistId: participant.activistId,
            },
          },

          data: {
            awardedPoints: next,
          },
        });
      }

      await this.adjustRating(
        tx,
        participant.activistId,
        previous,
        next,
      );
    }
  }

  async getAccess(
    userId: string,
    db: Prisma.TransactionClient = this.prisma,
  ) {
    const activist = await db.activist.findUnique({
      where: { userId },
      select: { id: true },
    });

    // На этапе разработки управление доступно
    // всем авторизованным пользователям.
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
      throw new ForbiddenException(
        'Необходим статус активиста',
      );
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

          select: {
            isAuthor: true,
          },
        })
      : null;

    return {
      canManage: access.canManage,
      canEditTasks: access.canManage || !!participant,
      canEditTeam: access.canManage || !!participant?.isAuthor,
    };
  }

  async assertCanEditTasks(
    userId: string,
    eventId: string,
  ) {
    if (!(await this.permissions(userId, eventId)).canEditTasks) {
      throw new ForbiddenException(
        'Изменять задачи могут участники мероприятия и управляющий',
      );
    }
  }

  async findPublic() {
    return this.prisma.event.findMany({
      orderBy: {
        startsAt: 'asc',
      },

      where: {
        status: {
          not: 'CANCELLED',
        },
      },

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
      orderBy: {
        startsAt: 'asc',
      },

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
            [
              p.activist.user.surname,
              p.activist.user.name,
            ].join(' '),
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
          select: {
            participants: true,
          },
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
      throw new NotFoundException(
        'Мероприятие не найдено',
      );
    }

    return {
      ...event,
      permissions: await this.permissions(userId, id),
    };
  }

  async create(data: CreateEventDto, userId: string) {
    const access = await this.getAccess(userId);

    if (!access.activistId) {
      throw new ForbiddenException(
        'Сначала необходимо стать активистом',
      );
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
      throw new BadRequestException(
        'Активист добавлен несколько раз',
      );
    }

    // Создатель мероприятия автоматически становится автором.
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
        p =>
          p.activistId !== creatorId &&
          p.contribution === 'AUTHOR',
      )
    ) {
      throw new ForbiddenException(
        'Назначать других авторов может только управляющий',
      );
    }

    const activistIds = participants.map(
      participant => participant.activistId,
    );

    if (new Set(activistIds).size !== activistIds.length) {
      throw new BadRequestException(
        'Активист добавлен в мероприятие несколько раз',
      );
    }

    if (activistIds.length > 0) {
      const activeActivists = await this.prisma.activist.findMany({
        where: {
          id: {
            in: activistIds,
          },

          user: {
            status: 'ACTIVE',
          },
        },

        select: {
          id: true,
        },
      });

      if (activeActivists.length !== activistIds.length) {
        throw new BadRequestException(
          'В составе есть неактивный или неизвестный активист',
        );
      }
    }

    return this.ratingTransaction(async tx => {
      const type = await tx.eventType.findUnique({
        where: {
          id: data.typeId,
        },
      });

      if (!type) {
        throw new NotFoundException(
          'Тип мероприятия не найден',
        );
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

            dueAt: task.dueAt
              ? new Date(task.dueAt)
              : null,

            sortOrder: task.sortOrder ?? index,
          })),
        });
      }

      if (participants.length) {
        await tx.eventParticipant.createMany({
          data: participants.map(participant => ({
            eventId: event.id,
            activistId: participant.activistId,

            isAuthor:
              participant.contribution === 'AUTHOR',

            isDistinguished:
              participant.contribution === 'DISTINGUISHED',

            eventRole:
              participant.eventRole?.trim() || null,
          })),
        });
      }

      // Начисляем баллы автору и остальным организаторам.
      await this.recalculateAwards(tx, event);

      return tx.event.findUniqueOrThrow({
        where: {
          id: event.id,
        },

        include: {
          type: true,
          tasks: true,

          _count: {
            select: {
              participants: true,
            },
          },
        },
      });
    });
  }

  async addTask(
    eventId: string,
    title: string,
    dueAt?: string,
  ) {
    const event = await this.prisma.event.findUnique({
      where: {
        id: eventId,
      },
    });

    if (!event) {
      throw new NotFoundException(
        'Мероприятие не найдено',
      );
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
      throw new NotFoundException(
        'Пункт плана не найден',
      );
    }

    return this.prisma.eventTask.findUniqueOrThrow({
      where: {
        id: taskId,
      },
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
      throw new NotFoundException(
        'Пункт плана не найден',
      );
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
      where: {
        id: eventId,
      },
    });

    if (!event) {
      throw new NotFoundException(
        'Мероприятие не найдено',
      );
    }

    // Завершённые мероприятия редактируются.
    // Отменённые мероприятия пока остаются закрытыми.
    if (event.status === 'CANCELLED') {
      throw new ConflictException(
        'Мероприятие отменено',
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

    const permissions = await this.permissions(
      userId,
      eventId,
      db,
    );

    if (!permissions.canEditTeam) {
      throw new ForbiddenException(
        'Нет права менять состав',
      );
    }

    if (
      !permissions.canManage &&
      (existing?.isAuthor || contribution === 'AUTHOR')
    ) {
      throw new ForbiddenException(
        'Изменять метку автора может только управляющий',
      );
    }

    return {
      event,
      existing,
    };
  }

  // Добавление организатора или изменение его метки.
  async saveParticipant(
    eventId: string,
    activistId: string,
    contribution: EventContribution,
    eventRole: string | undefined,
    userId: string,
  ) {
    return this.ratingTransaction(async tx => {
      const { event, existing } = await this.assertTeamChange(
        tx,
        userId,
        eventId,
        activistId,
        contribution,
      );

      const activist = await tx.activist.findFirst({
        where: {
          id: activistId,

          user: {
            status: 'ACTIVE',
          },
        },

        select: {
          id: true,
        },
      });

      if (!activist) {
        throw new NotFoundException(
          'Активист не найден',
        );
      }

      const flags = {
        isAuthor: contribution === 'AUTHOR',

        isDistinguished:
          contribution === 'DISTINGUISHED',

        eventRole:
          eventRole?.trim() || null,
      };

      const previous = existing?.awardedPoints ?? 0;
      const next = this.calculateAward(event, flags);

      const participant = await tx.eventParticipant.upsert({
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
          awardedPoints: next,
        },

        update: {
          ...flags,
          awardedPoints: next,
        },
      });

      await this.adjustRating(
        tx,
        activistId,
        previous,
        next,
      );

      return participant;
    });
  }

  // Удаление организатора с аннулированием его баллов.
  async removeParticipant(
    eventId: string,
    activistId: string,
    userId: string,
  ) {
    return this.ratingTransaction(async tx => {
      const { existing } = await this.assertTeamChange(
        tx,
        userId,
        eventId,
        activistId,
      );

      if (!existing) {
        throw new NotFoundException(
          'Участник мероприятия не найден',
        );
      }

      await tx.eventParticipant.delete({
        where: {
          eventId_activistId: {
            eventId,
            activistId,
          },
        },
      });

      await this.adjustRating(
        tx,
        activistId,
        existing.awardedPoints ?? 0,
        0,
      );

      return {
        success: true,
      };
    });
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
          select: {
            events: true,
          },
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

  async createType(
    userId: string,
    data: SaveEventTypeDto,
  ) {
    await this.requireManager(userId);

    try {
      return await this.prisma.eventType.create({
        data: this.typeData(data),

        include: {
          _count: {
            select: {
              events: true,
            },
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
            select: {
              events: true,
            },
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
              select: {
                events: true,
              },
            },
          },
        });

        if (!type) {
          throw new NotFoundException(
            'Тип мероприятия не найден',
          );
        }

        // Неиспользуемый тип удаляется навсегда.
        if (type._count.events === 0) {
          await tx.eventType.delete({
            where: { id },
          });

          return {
            ...type,
            deleted: true,
          };
        }

        if (type.archivedAt) {
          return {
            ...type,
            deleted: false,
          };
        }

        // Используемый тип сохраняется для истории.
        const archived = await tx.eventType.update({
          where: { id },

          data: {
            archivedAt: new Date(),
          },

          include: {
            _count: {
              select: {
                events: true,
              },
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
          select: {
            events: true,
          },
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

  // Изменение стоимости мероприятия.
  // Все организаторы автоматически получают перерасчёт.
  async updatePoints(
    userId: string,
    id: string,
    points: number,
  ) {
    return this.ratingTransaction(async tx => {
      await this.requireManager(userId, tx);

      const event = await tx.event.findUnique({
        where: { id },
      });

      if (!event) {
        throw new NotFoundException(
          'Мероприятие не найдено',
        );
      }

      if (event.status === 'CANCELLED') {
        throw new ConflictException(
          'Мероприятие отменено',
        );
      }

      const updated = await tx.event.update({
        where: { id },

        data: {
          points,
        },
      });

      await this.recalculateAwards(tx, updated);

      return updated;
    });
  }

  // Старый API сохраняется для совместимости.
  // Теперь он только пересчитывает баллы,
  // не завершает мероприятие и ничего не блокирует.
  async finalizeRating(userId: string, id: string) {
    return this.ratingTransaction(async tx => {
      await this.requireManager(userId, tx);

      const event = await tx.event.findUnique({
        where: { id },
      });

      if (!event) {
        throw new NotFoundException(
          'Мероприятие не найдено',
        );
      }

      if (event.status === 'CANCELLED') {
        throw new ConflictException(
          'Мероприятие отменено',
        );
      }

      await this.recalculateAwards(tx, event);

      return event;
    });
  }
}