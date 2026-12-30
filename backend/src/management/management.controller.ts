import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';

import { AuthGuard } from '@nestjs/passport';
import {
  ArrayMaxSize,
  IsArray,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  isUUID,
} from 'class-validator';

import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../database/prisma.service.js';

class SaveDepartmentDto {
  @IsString()
  @Length(1, 100)
  name: string;

  @IsString()
  @Matches(/^--[a-zA-Z][a-zA-Z0-9_-]{0,62}$/)
  color: string;

  @IsOptional()
  @IsUUID()
  leaderActivistId?: string | null;

  @IsArray()
  @ArrayMaxSize(10000)
  @IsUUID(undefined, { each: true })
  memberIds: string[];
}

const personSelect = {
  id: true,
  surname: true,
  name: true,
  patronymic: true,
} as const;

const departmentSelect = {
  id: true,
  name: true,
  color: true,
  leaderActivistId: true,

  leader: {
    select: {
      id: true,
      user: {
        select: personSelect,
      },
    },
  },

  members: {
    select: {
      userId: true,
      user: {
        select: personSelect,
      },
    },
  },

  createdAt: true,
  updatedAt: true,
} as const;

@Controller('management')
@UseGuards(AuthGuard('jwt'))
export class ManagementController {
  constructor(private readonly prisma: PrismaService) {}

  // Активисты

  @Get('people')
  async getPeople() {
    const people = await this.prisma.user.findMany({
      where: {
        status: 'ACTIVE',
        activist: {
          isNot: null,
        },
      },

      select: {
        ...personSelect,

        activist: {
          select: {
            id: true,
            photoUrl: true,
          },
        },

        departments: {
          orderBy: {
            department: {
              name: 'asc',
            },
          },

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

      orderBy: [
        { surname: 'asc' },
        { name: 'asc' },
      ],
    });

    return people.flatMap(({ activist, ...user }) =>
      activist
        ? [{
            ...user,
            activistId: activist.id,
            photoUrl: activist.photoUrl,
          }]
        : [],
    );
  }

  // Отделы

  @Get('departments')
  getDepartments() {
    return this.prisma.department.findMany({
      select: departmentSelect,
      orderBy: { name: 'asc' },
    });
  }

  @Get('departments/:id')
  async getDepartment(@Param('id', ParseUUIDPipe) id: string) {
    const department = await this.prisma.department.findUnique({
      where: { id },
      select: departmentSelect,
    });

    if (!department) {
      throw new NotFoundException('Отдел не найден');
    }

    return department;
  }

  @Post('departments')
  createDepartment(@Body() dto: SaveDepartmentDto) {
    return this.saveDepartment(null, dto);
  }

  @Patch('departments/:id')
  updateDepartment(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SaveDepartmentDto,
  ) {
    return this.saveDepartment(id, dto);
  }

  @Delete('departments/:id')
  async deleteDepartment(@Param('id', ParseUUIDPipe) id: string) {
    try {
      const department = await this.prisma.department.delete({
        where: { id },

        select: {
          id: true,
          name: true,
        },
      });

      // Связанные участники, роли и назначения ролей
      // удаляются автоматически благодаря onDelete: Cascade.

      // Название возвращается для журнала действий.
      return {
        success: true,
        id: department.id,
        name: department.name,
      };
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        throw new NotFoundException('Отдел не найден');
      }

      throw error;
    }
  }

  private async saveDepartment(
    id: string | null,
    dto: SaveDepartmentDto,
  ) {
    const name = dto.name.trim();

    if (!name) {
      throw new BadRequestException('Введите название отдела');
    }

    const leaderActivistId = dto.leaderActivistId ?? null;

    try {
      return await this.prisma.$transaction(async (tx) => {
        let leaderUserId: string | null = null;

        // Проверяем руководителя именно через Activist.
        if (leaderActivistId) {
          const leader = await tx.activist.findFirst({
            where: {
              id: leaderActivistId,
              user: {
                status: 'ACTIVE',
              },
            },

            select: {
              userId: true,
            },
          });

          if (!leader) {
            throw new BadRequestException(
              'Выбран несуществующий или неактивный руководитель',
            );
          }

          leaderUserId = leader.userId;
        }

        // Руководитель автоматически включается в состав отдела.
        const memberIds = [
          ...new Set([
            ...dto.memberIds,
            ...(leaderUserId ? [leaderUserId] : []),
          ]),
        ];

        const people = await tx.user.findMany({
          where: {
            id: { in: memberIds },
            status: 'ACTIVE',
            activist: {
              isNot: null,
            },
          },

          select: {
            id: true,
          },
        });

        if (people.length !== memberIds.length) {
          throw new BadRequestException(
            'Выбран несуществующий или неактивный активист',
          );
        }

        if (id) {
          const existing = await tx.department.findUnique({
            where: { id },
            select: { id: true },
          });

          if (!existing) {
            throw new NotFoundException('Отдел не найден');
          }
        }

        const department = id
          ? await tx.department.update({
              where: { id },
              data: {
                name,
                color: dto.color,
                leaderActivistId,
              },
            })
          : await tx.department.create({
              data: {
                name,
                color: dto.color,
                leaderActivistId,
              },
            });

        // Удаляем только тех, кого исключили из отдела.
        // Их внутренние роли удалятся каскадно.
        await tx.departmentMember.deleteMany({
          where: {
            departmentId: department.id,
            userId: {
              notIn: memberIds,
            },
          },
        });

        // Существующие участники и их роли сохраняются.
        await tx.departmentMember.createMany({
          data: memberIds.map((userId) => ({
            userId,
            departmentId: department.id,
          })),
          skipDuplicates: true,
        });

        return tx.department.findUniqueOrThrow({
          where: {
            id: department.id,
          },
          select: departmentSelect,
        });
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2002') {
          throw new ConflictException(
            'Отдел с таким названием уже существует',
          );
        }

        if (error.code === 'P2025') {
          throw new NotFoundException('Отдел не найден');
        }
      }

      throw error;
    }
  }

  // История действий

  @Get('history/filters')
  async getHistoryFilters() {
    const [departments, historicalDepartments, actors, actions] =
      await Promise.all([
        this.prisma.department.findMany({
          select: {
            id: true,
            name: true,
          },
          orderBy: { name: 'asc' },
        }),

        // Получаем также отделы, которых больше нет в БД,
        // но которые сохранились в истории действий.
        this.prisma.$queryRaw<{ id: string; name: string }[]>`
          SELECT DISTINCT ON (d.id)
            d.id,
            d.name
          FROM "AuditLog" AS a
          CROSS JOIN LATERAL
            unnest(a."departmentIds", a."departmentNames")
            AS d(id, name)
          WHERE d.id IS NOT NULL
            AND d.name IS NOT NULL
          ORDER BY d.id, a."createdAt" DESC, a.id DESC
        `,

        this.prisma.auditLog.findMany({
          where: {
            actorId: {
              not: null,
            },
          },

          select: {
            actorId: true,
            actorName: true,
          },

          distinct: ['actorId'],
          orderBy: { createdAt: 'desc' },
        }),

        this.prisma.auditLog.findMany({
          select: {
            action: true,
          },
          distinct: ['action'],
        }),
      ]);

    const departmentMap = new Map(
      departments.map((department) => [
        department.id,
        department,
      ]),
    );

    for (const department of historicalDepartments) {
      if (!departmentMap.has(department.id)) {
        departmentMap.set(department.id, {
          id: department.id,
          name: `${department.name} (удалён)`,
        });
      }
    }

    return {
      departments: [...departmentMap.values()].sort(
        (a, b) => a.name.localeCompare(b.name, 'ru'),
      ),

      actors,

      actions: actions
        .map((item) => item.action)
        .sort(),
    };
  }

  @Get('history')
  async getHistory(
    @Query('q') q?: string,
    @Query('departmentId') departmentId?: string,
    @Query('actorId') actorId?: string,
    @Query('action') action?: string,
    @Query('page') pageValue?: string,
  ) {
    const search =
      typeof q === 'string'
        ? q.trim().slice(0, 200)
        : '';

    const page = Math.max(
      1,
      Math.min(100000, Math.floor(Number(pageValue) || 1)),
    );

    const pageSize = 30;

    const where: Prisma.AuditLogWhereInput = {};

    if (departmentId) {
      where.departmentIds = {
        has: departmentId,
      };
    }

    if (actorId === 'system') {
      where.actorId = null;
    } else if (actorId) {
      if (!isUUID(actorId)) {
        throw new BadRequestException('Некорректный ID пользователя');
      }

      where.actorId = actorId;
    }

    if (action) {
      where.action = action;
    }

    if (search) {
      where.OR = [
        {
          actorName: {
            contains: search,
            mode: 'insensitive',
          },
        },
        {
          description: {
            contains: search,
            mode: 'insensitive',
          },
        },
        {
          resource: {
            contains: search,
            mode: 'insensitive',
          },
        },
        {
          resourceId: {
            contains: search,
            mode: 'insensitive',
          },
        },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,

        orderBy: [
          { createdAt: 'desc' },
          { id: 'desc' },
        ],

        skip: (page - 1) * pageSize,
        take: pageSize,
      }),

      this.prisma.auditLog.count({ where }),
    ]);

    return {
      items,
      total,
      page,
      pageSize,
    };
  }
}