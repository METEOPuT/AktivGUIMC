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

type NewsFile = { filename: string };
type NewsStatusValue = 'DRAFT' | 'SCHEDULED' | 'PUBLISHED';

@Injectable()
export class NewsService implements OnModuleInit, OnModuleDestroy {
  private publishTimer?: NodeJS.Timeout;

  constructor(private readonly prisma: PrismaService) {}

  onModuleInit() {
    this.publishTimer = setInterval(() => {
      void this.publishDue().catch((error: unknown) =>
        console.error('Не удалось опубликовать отложенные новости', error),
      );
    }, 30_000);

    this.publishTimer.unref();
  }

  onModuleDestroy() {
    if (this.publishTimer) {
      clearInterval(this.publishTimer);
    }
  }

  async listPublished() {
    await this.publishDue();

    return this.prisma.news.findMany({
      where: { status: 'PUBLISHED' },
      orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async listFeatured() {
    await this.publishDue();

    return this.prisma.news.findMany({
      where: { status: 'PUBLISHED', isFeatured: true },
      orderBy: [{ featuredOrder: 'asc' }, { publishedAt: 'desc' }],
    });
  }

  async listForManagement(status?: NewsStatusValue) {
    await this.publishDue();

    return this.prisma.news.findMany({
      ...(status ? { where: { status } } : {}),
      orderBy: [
        { isFeatured: 'desc' },
        { featuredOrder: 'asc' },
        { publishAt: 'asc' },
        { updatedAt: 'desc' },
      ],
    });
  }

  async setFeatured(id: string, isFeatured: boolean) {
    const news = await this.findOne(id);

    if (!isFeatured) {
      return this.prisma.news.update({
        where: { id },
        data: { isFeatured: false, featuredOrder: 0 },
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

    const featuredCount = await this.prisma.news.count({
      where: { status: 'PUBLISHED', isFeatured: true },
    });

    if (featuredCount >= 3) {
      throw new BadRequestException(
        'На витрине может быть не больше трёх новостей',
      );
    }

    const lastFeatured = await this.prisma.news.findFirst({
      where: { status: 'PUBLISHED', isFeatured: true },
      orderBy: { featuredOrder: 'desc' },
      select: { featuredOrder: true },
    });

    return this.prisma.news.update({
      where: { id },
      data: {
        isFeatured: true,
        featuredOrder: (lastFeatured?.featuredOrder ?? 0) + 1,
      },
    });
  }

  async findOne(id: string) {
    const news = await this.prisma.news.findUnique({ where: { id } });

    if (!news) {
      throw new NotFoundException('Новость не найдена');
    }

    return news;
  }

  async create(dto: SaveNewsDto, files: NewsFile[] = []) {
    if (files.length > 10) {
      throw new BadRequestException(
        'У новости может быть не больше 10 фотографий',
      );
    }

    const publication = this.resolvePublication(dto);

    return this.prisma.news.create({
      data: {
        title: dto.title.trim(),
        excerpt: dto.excerpt?.trim() || null,
        content: dto.content.trim(),
        imageUrls: files.map((file) => `/uploads/news/${file.filename}`),
        ...publication,
      },
    });
  }

  async update(id: string, dto: SaveNewsDto, files: NewsFile[] = []) {
    const existing = await this.findOne(id);
    const publication = this.resolvePublication(dto, existing.status);

    const requestedKeptUrls =
      dto.keepImageUrls === undefined
        ? existing.imageUrls
        : this.parseKeptImageUrls(dto.keepImageUrls, existing.imageUrls);

    const imageUrls = [
      ...requestedKeptUrls,
      ...files.map((file) => `/uploads/news/${file.filename}`),
    ];

    if (imageUrls.length > 10) {
      throw new BadRequestException(
        'У новости может быть не больше 10 фотографий',
      );
    }

    const updated = await this.prisma.news.update({
      where: { id },
      data: {
        title: dto.title.trim(),
        excerpt: dto.excerpt?.trim() || null,
        content: dto.content.trim(),
        imageUrls,
        ...publication,
        ...(publication.status === 'PUBLISHED'
          ? {}
          : { isFeatured: false, featuredOrder: 0 }),
      },
    });

    const removedImageUrls = existing.imageUrls.filter(
      (imageUrl) => !imageUrls.includes(imageUrl),
    );

    await Promise.all(
      removedImageUrls.map((imageUrl) => this.removeImage(imageUrl)),
    );

    return updated;
  }

  async remove(id: string) {
    const existing = await this.findOne(id);

    await this.prisma.news.delete({ where: { id } });

    await Promise.all(
      existing.imageUrls.map((imageUrl) => this.removeImage(imageUrl)),
    );

    return { success: true };
  }

  private parseKeptImageUrls(value: string, existingImageUrls: string[]) {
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
      !requested.every((item) => typeof item === 'string')
    ) {
      throw new BadRequestException(
        'Некорректный список фотографий новости',
      );
    }

    return requested.filter((imageUrl): imageUrl is string =>
      existingImageUrls.includes(imageUrl),
    );
  }

  async publishDue() {
    const now = new Date();

    const due = await this.prisma.news.findMany({
      where: { status: 'SCHEDULED', publishAt: { lte: now } },
      select: { id: true, publishAt: true },
    });

    await Promise.all(
      due.map((item) =>
        this.prisma.news.updateMany({
          where: { id: item.id, status: 'SCHEDULED' },
          data: {
            status: 'PUBLISHED',
            publishedAt: item.publishAt ?? now,
          },
        }),
      ),
    );
  }

  private resolvePublication(
    dto: SaveNewsDto,
    currentStatus?: string,
  ): {
    status: NewsStatusValue;
    publishAt: Date | null;
    publishedAt?: Date | null;
  } {
    const requested = dto.status ?? currentStatus ?? 'DRAFT';

    if (requested === 'SCHEDULED') {
      if (!dto.publishAt) {
        throw new BadRequestException(
          'Для отложенной новости укажите дату и время публикации',
        );
      }

      const publishAt = new Date(dto.publishAt);

      if (Number.isNaN(publishAt.getTime())) {
        throw new BadRequestException('Некорректная дата публикации');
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
          : { publishedAt: new Date() }),
      };
    }

    return {
      status: 'DRAFT',
      publishAt: null,
      publishedAt: null,
    };
  }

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
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        throw error;
      }
    }
  }
}