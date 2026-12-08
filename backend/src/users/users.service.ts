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
        createdAt: true,
      },
    });
  }

  async processApplications(approveIds: string[], rejectIds: string[]) {
    if (!approveIds.length && !rejectIds.length) {
      throw new BadRequestException('Нет заявок для обработки');
    }

    // Запускаем в транзакции, чтобы либо всё прошло, либо ничего
    return this.prisma.$transaction(async (tx) => {
      // 1. Одобряем (меняем статус на ACTIVE)
      if (approveIds.length > 0) {
        await tx.user.updateMany({
          where: { id: { in: approveIds }, status: 'PENDING' },
          data: { status: 'ACTIVE' },
        });
      }

      // 2. Отклоняем (удаляем из БД)
      if (rejectIds.length > 0) {
        await tx.user.deleteMany({
          where: { id: { in: rejectIds }, status: 'PENDING' },
        });
      }

      return { success: true };
    });
  }
}