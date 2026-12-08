import { ExtractJwt, Strategy } from 'passport-jwt';
import { PassportStrategy } from '@nestjs/passport';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private prisma: PrismaService) {
    super({
      // Берем токен из заголовка Authorization: Bearer <token>
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: process.env.JWT_SECRET || 'super-secret-key-change-me',
    });
  }

  async validate(payload: { sub: string; email: string }) {
    // Ищем пользователя по ID из токена
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: { 
        id: true, 
        email: true, 
        surname: true, 
        name: true, 
        patronymic: true, 
        status: true 
      },
    });

    // Если юзера нет или он не активен — не пускаем
    if (!user || user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Пользователь не найден или не активирован');
    }
    
    return user; // Это вернется в req.user
  }
}