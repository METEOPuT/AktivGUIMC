import {
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';
import { RegisterDto } from './dto/register.dto.js';
import { Prisma } from '../generated/prisma/client.js';
import * as argon2 from 'argon2';

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService) {}

  async register(dto: RegisterDto) {
    // Проверяем, существует ли пользователь с таким email
    const existingUser = await this.prisma.user.findUnique({
      where: {
        email: dto.email.toLowerCase(),
      },
    });

    if (existingUser) {
      throw new ConflictException(
        'Пользователь с таким email уже зарегистрирован.',
      );
    }

    // Хешируем пароль
    const passwordHash = await argon2.hash(dto.password);

    try {
      // Создаём пользователя
      const user = await this.prisma.user.create({
        data: {
          surname: dto.surname.trim(),
          name: dto.name.trim(),
          patronymic: dto.patronymic?.trim() || null,
          email: dto.email.trim().toLowerCase(),
          phone: dto.phone,
          tg: dto.tg,
          passwordHash,
          status: 'PENDING',
        },
        select: {
          id: true,
          surname: true,
          name: true,
          patronymic: true,
          email: true,
          status: true,
          createdAt: true,
        },
      });

      return {
        message: 'Заявка успешно отправлена.',
        user,
      };
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        throw new ConflictException('Пользователь с таким email уже зарегистрирован.');
      }
      throw e;
    }
  }
}