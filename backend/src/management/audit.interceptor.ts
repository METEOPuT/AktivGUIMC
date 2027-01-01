import {
  CallHandler,
  ExecutionContext,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { isUUID } from 'class-validator';
import { Observable, concatMap } from 'rxjs';
import type { Request } from 'express';

import { PrismaService } from '../database/prisma.service.js';

type Dictionary = Record<string, unknown>;

interface AuditActor {
  id: string;
  name: string;
  departments: {
    id: string;
    name: string;
  }[];
}

interface AuditRequest extends Request {
  file?: unknown;
  files?: unknown;
}

function asRecord(value: unknown): Dictionary {
  if (
    value &&
    typeof value === 'object' &&
    !Array.isArray(value)
  ) {
    return value as Dictionary;
  }

  return {};
}

function safeText(value: unknown): string {
  return typeof value === 'string'
    ? value.trim().slice(0, 200)
    : '';
}

@Injectable()
export class AuditInterceptor
  implements NestInterceptor
{
  private readonly logger = new Logger(
    AuditInterceptor.name,
  );

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Promise<Observable<unknown>> {
    if (context.getType() !== 'http') {
      return next.handle();
    }

    const request =
      context.switchToHttp().getRequest<AuditRequest>();

    const method = request.method.toUpperCase();

    if (
      !['POST', 'PATCH', 'PUT', 'DELETE'].includes(method)
    ) {
      return next.handle();
    }

    const path = request.path;

    // Обновление токена происходит автоматически.
    // Оно не должно засорять журнал.
    if (path === '/auth/refresh') {
      return next.handle();
    }

    let actor: AuditActor | null = null;

    try {
      actor = await this.resolveActor(request);
    } catch {
      this.logger.warn(
        'Не удалось определить автора действия',
      );
    }

    return next.handle().pipe(
      concatMap(async (result: unknown) => {
        try {
          const response = asRecord(result);

          if (
            path === '/auth/login' ||
            path === '/auth/register'
          ) {
            const responseUser =
              asRecord(response.user);

            if (
              typeof responseUser.id === 'string' &&
              isUUID(responseUser.id)
            ) {
              actor = await this.findActor(
                responseUser.id,
              );
            }
          }

          await this.writeLog(
            request,
            response,
            actor,
          );
        } catch (error) {
          this.logger.error(
            'Не удалось записать действие в журнал',
            error instanceof Error
              ? error.stack
              : undefined,
          );
        }

        return result;
      }),
    );
  }

  private async resolveActor(
    request: AuditRequest,
  ): Promise<AuditActor | null> {
    const authenticatedUser =
      asRecord(request.user);

    if (
      typeof authenticatedUser.id === 'string' &&
      isUUID(authenticatedUser.id)
    ) {
      return this.findActor(authenticatedUser.id);
    }

    const authorization =
      request.headers.authorization;

    const secret = process.env.JWT_SECRET;

    if (
      secret &&
      authorization?.startsWith('Bearer ')
    ) {
      try {
        const payload =
          await this.jwt.verifyAsync<{
            sub: string;
          }>(
            authorization.slice(7),
            { secret },
          );

        if (isUUID(payload.sub)) {
          return this.findActor(payload.sub);
        }
      } catch {
        // Недействительный токен.
      }
    }

    if (request.path === '/auth/logout') {
      const cookies = asRecord(request.cookies);
      const refreshToken = cookies.refresh_token;

      if (typeof refreshToken === 'string') {
        const token =
          await this.prisma.refreshToken.findUnique({
            where: {
              token: refreshToken,
            },
            select: {
              userId: true,
              expiresAt: true,
            },
          });

        if (
          token &&
          token.expiresAt > new Date()
        ) {
          return this.findActor(token.userId);
        }
      }
    }

    return null;
  }

  private async findActor(
    id: string,
  ): Promise<AuditActor | null> {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        surname: true,
        name: true,
        patronymic: true,

        departments: {
          select: {
            department: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
      },
    });

    if (!user) {
      return null;
    }

    return {
      id: user.id,

      name: [
        user.surname,
        user.name,
        user.patronymic,
      ]
        .filter(Boolean)
        .join(' '),

      departments: user.departments.map(
        (membership) => membership.department,
      ),
    };
  }

  private describeAction(
    request: AuditRequest,
    response: Dictionary,
  ) {
    const path = request.path;
    const method = request.method.toUpperCase();

    const title = safeText(response.title);

    let action =
      method === 'POST'
        ? 'CREATE'
        : method === 'DELETE'
          ? 'DELETE'
          : 'UPDATE';

    let resource = 'Система';
    let description = 'Изменение данных';

    if (path.startsWith('/news')) {
      resource = 'Новости';

      if (path.endsWith('/featured')) {
        action = 'SHOWCASE';

        description = response.isFeatured
          ? 'Новость добавлена на витрину'
          : 'Новость снята с витрины';
      } else if (method === 'POST') {
        description = 'Создана новость';
      } else if (method === 'DELETE') {
        description = 'Удалена новость';
      } else {
        description = 'Отредактирована новость';
      }

      if (title) {
        description += ` «${title}»`;
      }

      if (response.status === 'PUBLISHED') {
        description += ' · Опубликована';
      } else if (response.status === 'SCHEDULED') {
        description += ' · Запланирована';
      } else if (response.status === 'DRAFT') {
        description += ' · Черновик';
      }
    } else if (path.startsWith('/events')) {
      resource = 'Мероприятия';

      if (path.endsWith('/rating/finalize')) {
        resource = 'Рейтинг';
        description = 'Рейтинг мероприятия обработан (начисления и штрафы)';
      } else if (path === '/events/types' || path.startsWith('/events/types/')) {
        resource = 'Типы мероприятий';
        description = method === 'POST'
          ? 'Создан тип мероприятия'
          : method === 'DELETE'
            ? (response.deleted === true
                ? 'Тип мероприятия удалён навсегда'
                : 'Тип мероприятия перенесён в архив')
            : path.endsWith('/restore')
              ? 'Тип мероприятия восстановлен из архива'
              : 'Изменён тип мероприятия';
        if (typeof response.name === 'string') description += ` «${response.name}»`;
      } else if (path.endsWith('/coefficients')) {
        resource = 'Рейтинг';
        description = 'Изменены коэффициенты мероприятия';
      } else if (path.endsWith('/points')) {
        resource = 'Рейтинг';
        description = 'Изменены баллы мероприятия';
      } else if (path.includes('/tasks')) {
        resource = 'Задачи мероприятий';

        description =
          method === 'POST'
            ? 'Добавлена задача'
            : method === 'DELETE'
              ? 'Удалена задача'
              : 'Изменена задача';
      } else if (path.includes('/participants')) {
        resource = 'Участники мероприятий';

        description =
          method === 'DELETE'
            ? 'Удалён участник мероприятия'
            : 'Обновлён участник мероприятия';
      } else {
        description =
          method === 'POST'
            ? 'Создано мероприятие'
            : method === 'DELETE'
              ? 'Удалено мероприятие'
              : 'Изменено мероприятие';
      }

      if (title) {
        description += ` «${title}»`;
      }
    } else if (
      path === '/users/process-applications'
    ) {
      resource = 'Заявки';
      action = 'APPLICATIONS';

      const body = asRecord(request.body);

      const approved = Array.isArray(
        body.approveIds,
      )
        ? body.approveIds.length
        : 0;

      const rejected = Array.isArray(
        body.rejectIds,
      )
        ? body.rejectIds.length
        : 0;

      description =
        `Обработаны заявки: принято ${approved}, ` +
        `отклонено ${rejected}`;
    } else if (path.startsWith('/management/departments')) {
      resource = 'Отделы';

      const name = safeText(response.name);

      if (method === 'POST') {
        description = `Создан отдел «${name}»`;
      } else if (method === 'DELETE') {
        description = `Удалён отдел «${name}»`;
      } else {
        description = `Изменён отдел «${name}»`;
      }

      if (Array.isArray(response.members)) {
        description += ` · Участников: ${response.members.length}`;
      }
    } else if (path === '/auth/login') {
      resource = 'Авторизация';
      action = 'LOGIN';
      description = 'Вход в систему';
    } else if (path === '/auth/logout') {
      resource = 'Авторизация';
      action = 'LOGOUT';
      description = 'Выход из системы';
    } else if (path === '/auth/register') {
      resource = 'Заявки';
      action = 'REGISTER';
      description = 'Подана заявка в Актив';
    } else {
      description =
        `${method} ${safeText(path)}`;
    }

    return {
      action,
      resource,
      description,
    };
  }

  private countFiles(
    request: AuditRequest,
  ): number {
    if (Array.isArray(request.files)) {
      return request.files.length;
    }

    const groups = asRecord(request.files);

    const count = Object.values(groups).reduce(
      (total: number, value) =>
        total +
        (Array.isArray(value) ? value.length : 0),
      0,
    );

    return count + (request.file ? 1 : 0);
  }

  private async writeLog(
    request: AuditRequest,
    response: Dictionary,
    actor: AuditActor | null,
  ) {
    const event =
      this.describeAction(request, response);

    const departments = new Map(
      actor?.departments.map(
        (item) => [item.id, item.name] as const,
      ) ?? [],
    );

    if (
      event.resource === 'Отделы' &&
      typeof response.id === 'string' &&
      typeof response.name === 'string'
    ) {
      departments.set(
        response.id,
        response.name,
      );
    }

    const resourceId =
      safeText(response.id) ||
      safeText(request.params.id) ||
      null;

    const common = {
      actorId: actor?.id ?? null,
      actorName: actor?.name ?? 'Гость / система',

      departmentIds: [...departments.keys()],
      departmentNames: [...departments.values()],

      resource: event.resource,
      resourceId,

      method: request.method,
    };

    const fileCount = this.countFiles(request);

    await this.prisma.auditLog.createMany({
      data: [
        {
          ...common,
          action: event.action,
          description: event.description,
          fileCount: 0,
        },

        ...(fileCount > 0
          ? [
              {
                ...common,
                action: 'UPLOAD',
                description:
                  `Загружено файлов: ${fileCount}`,
                fileCount,
              },
            ]
          : []),
      ],
    });
  }
}