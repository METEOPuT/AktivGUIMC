import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  findPending() {
    return this.prisma.user.findMany({
      where: { status: 'PENDING' },
      orderBy: { createdAt: 'asc' }, // старые сверху — чтобы не залёживались
      select: {
        id: true,
        surname: true,
        name: true,
        patronymic: true,
        email: true,
        phone: true,
        tg: true,
        birthDate: true,
        createdAt: true,
      },
    });
  }

  async processApplications(approveIds: string[], rejectIds: string[]) {
    if (!approveIds.length && !rejectIds.length) {
      throw new BadRequestException('Нет заявок для обработки');
    }

    return this.prisma.$transaction(async (tx) => {
      // 1. Отклоняем (удаляем из БД) — это безопасно, у них еще нет связей
      if (rejectIds.length > 0) {
        await tx.user.deleteMany({
          where: { id: { in: rejectIds }, status: 'PENDING' },
        });
      }

      // 2. Одобряем
      if (approveIds.length > 0) {
        // Сначала меняем статус
        await tx.user.updateMany({
          where: { id: { in: approveIds }, status: 'PENDING' },
          data: { status: 'ACTIVE' },
        });

        // Затем создаем карточки Активистов
        // Используем createMany для оптимизации (один запрос вместо цикла)
        await tx.activist.createMany({
          data: approveIds.map(id => ({ userId: id })),
          skipDuplicates: true, // Защита, если карточка вдруг уже есть
        });
      }

      return { success: true };
    });
  }

  async dashboard(userId: string) {
    const [memberships, ranking, participation] = await Promise.all([
      this.prisma.departmentMember.findMany({
        where: { userId },
        orderBy: { department: { name: 'asc' } },
        select: {
          department: { select: { name: true } },
          roles: {
            orderBy: { role: { name: 'asc' } },
            select: { role: { select: { name: true } } },
          },
        },
      }),
      this.prisma.activist.findMany({
        where: { user: { status: 'ACTIVE' } },
        orderBy: [{ rating: 'desc' }, { id: 'asc' }],
        select: {
          userId: true,
          rating: true,
          photoUrl: true,
          user: { select: { name: true, surname: true } },
        },
      }),
      this.prisma.eventParticipant.findMany({
        where: {
          activist: { userId },
          OR: [
            { event: { status: { in: ['PREPARATION', 'IN_PROGRESS'] } } },
            { awardedPoints: { gt: 0 } },
            { awardedPoints: { lt: 0 } },
          ],
        },
        orderBy: { event: { startsAt: 'asc' } },
        select: {
          awardedPoints: true,
          event: {
            select: {
              id: true,
              title: true,
              startsAt: true,
              endsAt: true,
              status: true,
              points: true,
              type: { select: { name: true } },
              tasks: {
                where: { status: 'TODO' },
                orderBy: { dueAt: 'asc' },
                select: { id: true, title: true, dueAt: true },
              },
            },
          },
        },
      }),
    ]);

    return {
      departments: memberships.map(({ department, roles }) => ({
        name: department.name,
        roles: roles.map(({ role }) => role.name),
      })),
      ranking,
      events: participation
        .map(({ event }) => event)
        .filter(({ status }) => status === 'PREPARATION' || status === 'IN_PROGRESS'),
      awards: participation
        .filter(({ awardedPoints }) => (awardedPoints ?? 0) !== 0)
        .map(({ event, awardedPoints }) => ({
          id: event.id,
          title: event.title,
          date: event.endsAt,
          points: awardedPoints ?? 0,
        }))
        .sort((a, b) => b.date.getTime() - a.date.getTime()),
    };
  }

  async findAllActivists() {
    return this.prisma.activist.findMany({
      orderBy: { rating: 'desc' }, // Сначала самые высокие рейтинги
      include: {
        user: {
          select: {
            surname: true,
            name: true,
            patronymic: true,
            tg: true,
            email: true,
            departments: {
              orderBy: [{ department: { name: 'asc' } }, { departmentId: 'asc' }],
              take: 1,
              select: {
                department: { select: { id: true, name: true, color: true } },
              },
            },
          },
        },
      },
    });
  }

  async findUpcomingBirthdays() {
    return this.prisma.user.findMany({
      where: {
        status: 'ACTIVE',
        birthDate: { not: null },
      },

      select: {
        id: true,
        surname: true,
        name: true,
        patronymic: true,
        birthDate: true,

        activist: {
          select: {
            photoUrl: true,
          },
        },

        departments: {
          orderBy: {
            department: {
              name: 'asc',
            },
          },
          take: 1,

          select: {
            department: {
              select: {
                id: true,
                name: true,
                color: true,
              },
            },
          },
        },
      },
    });
  }
}