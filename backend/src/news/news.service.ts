import {
  BadRequestException,
  Injectable,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';

import { unlink } from 'node:fs/promises';
import { join } from 'node:path';

import { PrismaService } from '../database/prisma.service.js';
import { SaveNewsDto } from './dto/save-news.dto.js';

type NewsFile = {
  filename: string;
};

type NewsStatusValue =
  | 'DRAFT'
  | 'SCHEDULED'
  | 'PUBLISHED';

type ImageCrop = {
  x: number;
  y: number;
  width: number;
  height: number;
};

@Injectable()
export class NewsService
  implements OnModuleInit, OnModuleDestroy
{
  private publishTimer?: NodeJS.Timeout;

  constructor(
    private readonly prisma: PrismaService,
  ) {}

  onModuleInit() {
    this.publishTimer = setInterval(() => {
      void this.publishDue().catch((error: unknown) =>
        console.error(
          'Не удалось опубликовать отложенные новости',
          error,
        ),
      );
    }, 30_000);

    this.publishTimer.unref();
  }

  onModuleDestroy() {
    if (this.publishTimer) {
      clearInterval(this.publishTimer);
    }
  }

  // Опубликованные новости

  async listPublished() {
    await this.publishDue();

    return this.prisma.news.findMany({
      where: {
        status: 'PUBLISHED',
      },
      orderBy: [
        { publishedAt: 'desc' },
        { createdAt: 'desc' },
      ],
    });
  }

  // Новости на витрине главной страницы

  async listFeatured() {
    await this.publishDue();

    return this.prisma.news.findMany({
      where: {
        status: 'PUBLISHED',
        isFeatured: true,
      },
      orderBy: [
        { featuredOrder: 'asc' },
        { publishedAt: 'desc' },
      ],
    });
  }

  // Новости для панели SMM

  async listForManagement(status?: NewsStatusValue) {
    await this.publishDue();

    return this.prisma.news.findMany({
      ...(status
        ? {
            where: { status },
          }
        : {}),

      orderBy: [
        { isFeatured: 'desc' },
        { featuredOrder: 'asc' },
        { publishAt: 'asc' },
        { updatedAt: 'desc' },
      ],
    });
  }

  // Управление витриной

  async setFeatured(
    id: string,
    isFeatured: boolean,
  ) {
    const news = await this.findOne(id);

    if (!isFeatured) {
      return this.prisma.news.update({
        where: { id },
        data: {
          isFeatured: false,
          featuredOrder: 0,
        },
      });
    }

    if (news.status !== 'PUBLISHED') {
      throw new BadRequestException(
        'На витрину можно добавить только опубликованную новость',
      );
    }

    if (news.isFeatured) {
      return news;
    }

    const featuredCount =
      await this.prisma.news.count({
        where: {
          status: 'PUBLISHED',
          isFeatured: true,
        },
      });

    if (featuredCount >= 3) {
      throw new BadRequestException(
        'На витрине может быть не больше трёх новостей',
      );
    }

    const lastFeatured =
      await this.prisma.news.findFirst({
        where: {
          status: 'PUBLISHED',
          isFeatured: true,
        },
        orderBy: {
          featuredOrder: 'desc',
        },
        select: {
          featuredOrder: true,
        },
      });

    return this.prisma.news.update({
      where: { id },
      data: {
        isFeatured: true,
        featuredOrder:
          (lastFeatured?.featuredOrder ?? 0) + 1,
      },
    });
  }

  // Получение одной новости

  async findOne(id: string) {
    const news = await this.prisma.news.findUnique({
      where: { id },
    });

    if (!news) {
      throw new NotFoundException(
        'Новость не найдена',
      );
    }

    return news;
  }

  // Создание новости

  async create(
    dto: SaveNewsDto,
    files: NewsFile[] = [],
  ) {
    if (files.length > 10) {
      throw new BadRequestException(
        'У новости может быть не больше 10 фотографий',
      );
    }

    const publication = this.resolvePublication(dto);

    const imageUrls = files.map(
      (file) => `/uploads/news/${file.filename}`,
    );

    const imageCrops = this.parseImageCrops(
      dto.imageCrops,
      imageUrls.length,
    );

    return this.prisma.news.create({
      data: {
        title: dto.title.trim(),
        excerpt: dto.excerpt?.trim() || null,
        content: dto.content.trim(),

        imageUrls,
        imageCrops,

        ...publication,
      },
    });
  }

  // Редактирование новости

  async update(
    id: string,
    dto: SaveNewsDto,
    files: NewsFile[] = [],
  ) {
    const existing = await this.findOne(id);

    const publication = this.resolvePublication(
      dto,
      existing.status,
    );

    const requestedKeptUrls =
      dto.keepImageUrls === undefined
        ? existing.imageUrls
        : this.parseKeptImageUrls(
            dto.keepImageUrls,
            existing.imageUrls,
          );

    const imageUrls = [
      ...requestedKeptUrls,

      ...files.map(
        (file) => `/uploads/news/${file.filename}`,
      ),
    ];

    if (imageUrls.length > 10) {
      throw new BadRequestException(
        'У новости может быть не больше 10 фотографий',
      );
    }

    const oldCrops = Array.isArray(existing.imageCrops)
      ? existing.imageCrops
      : [];

    // Сохраняем новые настройки кадрирования.
    // Если настройки не переданы, используем прежние
    // координаты для оставшихся фотографий.

    const imageCrops: Array<ImageCrop | null> =
      dto.imageCrops !== undefined
        ? this.parseImageCrops(
            dto.imageCrops,
            imageUrls.length,
          )
        : imageUrls.map((url) => {
            const index = existing.imageUrls.indexOf(url);

            if (index < 0) {
              return null;
            }

            const crop = oldCrops[index];

            return this.isValidImageCrop(crop)
              ? crop
              : null;
          });

    const updated = await this.prisma.news.update({
      where: { id },

      data: {
        title: dto.title.trim(),
        excerpt: dto.excerpt?.trim() || null,
        content: dto.content.trim(),

        imageUrls,
        imageCrops,

        ...publication,

        ...(publication.status === 'PUBLISHED'
          ? {}
          : {
              isFeatured: false,
              featuredOrder: 0,
            }),
      },
    });

    // Удаляем фотографии, которые убрали из новости

    const removedImageUrls = existing.imageUrls.filter(
      (imageUrl) => !imageUrls.includes(imageUrl),
    );

    await Promise.all(
      removedImageUrls.map((imageUrl) =>
        this.removeImage(imageUrl),
      ),
    );

    return updated;
  }

  // Удаление новости и её фотографий

  async remove(id: string) {
    const existing = await this.findOne(id);

    await this.prisma.news.delete({
      where: { id },
    });

    await Promise.all(
      existing.imageUrls.map((imageUrl) =>
        this.removeImage(imageUrl),
      ),
    );

    return {
      success: true,
    };
  }

  // Проверка списка сохранённых фотографий

  private parseKeptImageUrls(
    value: string,
    existingImageUrls: string[],
  ): string[] {
    let requested: unknown;

    try {
      requested = JSON.parse(value);
    } catch {
      throw new BadRequestException(
        'Некорректный список фотографий новости',
      );
    }

    if (
      !Array.isArray(requested) ||
      !requested.every(
        (item) => typeof item === 'string',
      )
    ) {
      throw new BadRequestException(
        'Некорректный список фотографий новости',
      );
    }

    return Array.from(
      new Set(
        requested.filter(
          (imageUrl): imageUrl is string =>
            existingImageUrls.includes(imageUrl),
        ),
      ),
    );
  }

  // Проверка координат рамки кадрирования

  private isValidImageCrop(
    value: unknown,
  ): value is ImageCrop {
    if (
      value === null ||
      typeof value !== 'object' ||
      Array.isArray(value)
    ) {
      return false;
    }

    const crop = value as Record<string, unknown>;

    const {
      x,
      y,
      width,
      height,
    } = crop;

    if (
      typeof x !== 'number' ||
      typeof y !== 'number' ||
      typeof width !== 'number' ||
      typeof height !== 'number'
    ) {
      return false;
    }

    if (
      ![x, y, width, height].every(Number.isFinite)
    ) {
      return false;
    }

    return (
      x >= 0 &&
      y >= 0 &&
      width > 0 &&
      height > 0 &&
      x + width <= 1.000001 &&
      y + height <= 1.000001
    );
  }

  // Получение параметров кадрирования из FormData

  private parseImageCrops(
    value: string | undefined,
    imageCount: number,
  ): Array<ImageCrop | null> {
    if (value === undefined) {
      return Array.from(
        { length: imageCount },
        () => null,
      );
    }

    let parsed: unknown;

    try {
      parsed = JSON.parse(value);
    } catch {
      throw new BadRequestException(
        'Некорректные параметры кадрирования',
      );
    }

    if (
      !Array.isArray(parsed) ||
      parsed.length !== imageCount
    ) {
      throw new BadRequestException(
        'Количество рамок не соответствует количеству фотографий',
      );
    }

    return parsed.map((item: unknown) => {
      if (item === null) {
        return null;
      }

      if (!this.isValidImageCrop(item)) {
        throw new BadRequestException(
          'Некорректная рамка или выход за пределы фотографии',
        );
      }

      return {
        x: item.x,
        y: item.y,
        width: item.width,
        height: item.height,
      };
    });
  }

  // Автоматическая публикация отложенных новостей

  async publishDue() {
    const now = new Date();

    const due = await this.prisma.news.findMany({
      where: {
        status: 'SCHEDULED',
        publishAt: {
          lte: now,
        },
      },

      select: {
        id: true,
        title: true,
        publishAt: true,
      },
    });

    await Promise.all(
      due.map((item) =>
        this.prisma.$transaction(async (tx) => {
          const updated = await tx.news.updateMany({
            where: {
              id: item.id,
              status: 'SCHEDULED',
              publishAt: item.publishAt,
            },

            data: {
              status: 'PUBLISHED',
              publishedAt: item.publishAt ?? now,
              publishAt: null,
            },
          });

          if (updated.count === 0) {
            return;
          }

          await tx.auditLog.create({
            data: {
              actorName: 'Система',

              action: 'PUBLISH',
              resource: 'Новости',
              resourceId: item.id,

              description:
                `Автоматически опубликована новость «${item.title}»`,
            },
          });
        }),
      ),
    );
  }

  // Определение статуса и времени публикации

  private resolvePublication(
    dto: SaveNewsDto,
    currentStatus?: string,
  ): {
    status: NewsStatusValue;
    publishAt: Date | null;
    publishedAt?: Date | null;
  } {
    const requested =
      dto.status ?? currentStatus ?? 'DRAFT';

    if (requested === 'SCHEDULED') {
      if (!dto.publishAt) {
        throw new BadRequestException(
          'Для отложенной новости укажите дату и время публикации',
        );
      }

      const publishAt = new Date(dto.publishAt);

      if (Number.isNaN(publishAt.getTime())) {
        throw new BadRequestException(
          'Некорректная дата публикации',
        );
      }

      if (publishAt.getTime() <= Date.now()) {
        throw new BadRequestException(
          'Дата отложенной публикации должна быть в будущем',
        );
      }

      return {
        status: 'SCHEDULED',
        publishAt,
        publishedAt: null,
      };
    }

    if (requested === 'PUBLISHED') {
      return {
        status: 'PUBLISHED',
        publishAt: null,

        ...(currentStatus === 'PUBLISHED'
          ? {}
          : {
              publishedAt: new Date(),
            }),
      };
    }

    return {
      status: 'DRAFT',
      publishAt: null,
      publishedAt: null,
    };
  }

  // Физическое удаление фотографии с диска

  private async removeImage(imageUrl: string) {
    const prefix = '/uploads/news/';

    if (!imageUrl.startsWith(prefix)) {
      return;
    }

    try {
      await unlink(
        join(
          process.cwd(),
          'uploads',
          'news',
          imageUrl.slice(prefix.length),
        ),
      );
    } catch (error) {
      if (
        (error as NodeJS.ErrnoException).code !== 'ENOENT'
      ) {
        throw error;
      }
    }
  }
}