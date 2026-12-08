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
          },
        },
      },
    });
  }

  async findUpcomingBirthdays() {
    return this.prisma.user.findMany({
      where: {
        status: 'ACTIVE',
        birthDate: { not: null }, // Только те, у кого указана дата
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
      },
    });
  }
}