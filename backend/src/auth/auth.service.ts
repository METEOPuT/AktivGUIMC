import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';
import { RegisterDto } from './dto/register.dto.js';
import { Prisma } from '../generated/prisma/client.js';
import * as argon2 from 'argon2';
import { JwtService } from '@nestjs/jwt';
import { randomBytes } from 'crypto';
import type { Response } from 'express';

@Injectable()
export class AuthService {
  // 1. Добавили JwtService в конструктор!
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  async register(dto: RegisterDto) {
    const existingUser = await this.prisma.user.findUnique({
      where: { email: dto.email.toLowerCase() },
    });

    if (existingUser) {
      throw new ConflictException('Пользователь с таким email уже зарегистрирован.');
    }

    const passwordHash = await argon2.hash(dto.password);

    try {
      const user = await this.prisma.user.create({
        data: {
          surname: dto.surname.trim(),
          name: dto.name.trim(),
          patronymic: dto.patronymic?.trim() || null,
          email: dto.email.trim().toLowerCase(),
          phone: dto.phone,
          tg: dto.tg,
          birthDate: dto.birthDate ? new Date(dto.birthDate) : null,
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

      return { message: 'Заявка успешно отправлена.', user };
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        throw new ConflictException('Пользователь с таким email уже зарегистрирован.');
      }
      throw e;
    }
  }

  async login(email: string, pass: string) {
    const user = await this.prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    
    if (!user || !(await argon2.verify(user.passwordHash, pass))) {
      throw new UnauthorizedException('Неверный email или пароль');
    }
    
    if (user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Аккаунт еще не активирован');
    }

    const accessToken = this.jwtService.sign(
      { sub: user.id, email: user.email },
      { expiresIn: '15m' }
    );

    const refreshToken = randomBytes(40).toString('hex'); 
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 30);

    await this.prisma.refreshToken.create({
      data: { token: refreshToken, userId: user.id, expiresAt },
    });

    return {
      access_token: accessToken,
      refresh_token: refreshToken,
      user: {
        id: user.id,
        email: user.email,
        surname: user.surname,
        name: user.name,
        patronymic: user.patronymic,
      },
    };
  }

  // 2. Добавили метод refresh
  async refresh(oldToken: string, res: Response) {
    // Ищем токен в БД и подтягиваем пользователя
    const tokenRecord = await this.prisma.refreshToken.findUnique({
      where: { token: oldToken },
      include: { user: true },
    });

    // Если токена нет или он просрочен
    if (!tokenRecord || tokenRecord.expiresAt < new Date()) {
      throw new UnauthorizedException('Токен истек или невалиден');
    }

    // Генерируем новые токены
    const accessToken = this.jwtService.sign(
      { sub: tokenRecord.user.id, email: tokenRecord.user.email },
      { expiresIn: '15m' }
    );

    const newRefreshToken = randomBytes(40).toString('hex');
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 30);

    // Обновляем запись в БД
    await this.prisma.refreshToken.update({
      where: { id: tokenRecord.id },
      data: { token: newRefreshToken, expiresAt },
    });

    // Обновляем куку
    res.cookie('refresh_token', newRefreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 30 * 24 * 60 * 60 * 1000,
      path: '/auth',
    });

    return {
      access_token: accessToken,
      user: {
        id: tokenRecord.user.id,
        email: tokenRecord.user.email,
        surname: tokenRecord.user.surname,
        name: tokenRecord.user.name,
        patronymic: tokenRecord.user.patronymic,
      },
    };
  }

  async logout(refreshToken: string) {
    if (!refreshToken) return;
    
    // Удаляем токен из базы, если он там есть
    await this.prisma.refreshToken.deleteMany({
      where: { token: refreshToken },
    });
  }
}