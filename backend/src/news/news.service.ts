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
    if (this.publishTimer) clearInterval(this.publishTimer);
  }

  async listPublished() {
    await this.publishDue();
    return this.prisma.news.findMany({
      where: { status: 'PUBLISHED' },
      orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async listForManagement(status?: NewsStatusValue) {
    await this.publishDue();
    return this.prisma.news.findMany({
      ...(status ? { where: { status } } : {}),
      orderBy: [{ publishAt: 'asc' }, { updatedAt: 'desc' }],
    });
  }

  async findOne(id: string) {
    const news = await this.prisma.news.findUnique({ where: { id } });
    if (!news) throw new NotFoundException('Новость не найдена');
    return news;
  }

  async create(dto: SaveNewsDto, file?: NewsFile) {
    const publication = this.resolvePublication(dto);

    return this.prisma.news.create({
      data: {
        title: dto.title.trim(),
        excerpt: dto.excerpt?.trim() || null,
        content: dto.content.trim(),
        imageUrl: file ? `/uploads/news/${file.filename}` : null,
        ...publication,
      },
    });
  }

  async update(id: string, dto: SaveNewsDto, file?: NewsFile) {
    const existing = await this.findOne(id);
    const publication = this.resolvePublication(dto, existing.status);

    const updated = await this.prisma.news.update({
      where: { id },
      data: {
        title: dto.title.trim(),
        excerpt: dto.excerpt?.trim() || null,
        content: dto.content.trim(),
        ...(file
          ? { imageUrl: `/uploads/news/${file.filename}` }
          : dto.removeImage === 'true'
            ? { imageUrl: null }
            : {}),
        ...publication,
      },
    });

    if ((file || dto.removeImage === 'true') && existing.imageUrl) {
      await this.removeImage(existing.imageUrl);
    }

    return updated;
  }

  async remove(id: string) {
    const existing = await this.findOne(id);
    await this.prisma.news.delete({ where: { id } });
    if (existing.imageUrl) await this.removeImage(existing.imageUrl);
    return { success: true };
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
          data: { status: 'PUBLISHED', publishedAt: item.publishAt ?? now },
        }),
      ),
    );
  }

  private resolvePublication(
    dto: SaveNewsDto,
    currentStatus?: string,
  ): { status: NewsStatusValue; publishAt: Date | null; publishedAt?: Date | null } {
    const requested = dto.status ?? currentStatus ?? 'DRAFT';

    if (requested === 'SCHEDULED') {
      if (!dto.publishAt) {
        throw new BadRequestException('Для отложенной новости укажите дату и время публикации');
      }

      const publishAt = new Date(dto.publishAt);
      if (Number.isNaN(publishAt.getTime())) {
        throw new BadRequestException('Некорректная дата публикации');
      }
      if (publishAt.getTime() <= Date.now()) {
        throw new BadRequestException('Дата отложенной публикации должна быть в будущем');
      }

      return { status: 'SCHEDULED', publishAt, publishedAt: null };
    }

    if (requested === 'PUBLISHED') {
      return {
        status: 'PUBLISHED',
        publishAt: null,
        ...(currentStatus === 'PUBLISHED' ? {} : { publishedAt: new Date() }),
      };
    }

    return { status: 'DRAFT', publishAt: null, publishedAt: null };
  }

  private async removeImage(imageUrl: string) {
    const prefix = '/uploads/news/';
    if (!imageUrl.startsWith(prefix)) return;

    try {
      await unlink(join(process.cwd(), 'uploads', 'news', imageUrl.slice(prefix.length)));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
  }
}