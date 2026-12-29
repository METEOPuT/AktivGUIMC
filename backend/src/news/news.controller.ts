import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { SaveNewsDto } from './dto/save-news.dto.js';
import { SetNewsFeaturedDto } from './dto/set-news-featured.dto.js';
import { NewsService } from './news.service.js';

type UploadedNewsFile = { filename: string };

const uploadDirectory = join(process.cwd(), 'uploads', 'news');
mkdirSync(uploadDirectory, { recursive: true });

const imageExtensions: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
};

const allowedImageTypes = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const imageUpload = FilesInterceptor('images', 10, {
  storage: diskStorage({
    destination: uploadDirectory,
    filename: (_request, file, callback) => {
      callback(
        null,
        `${randomUUID()}${imageExtensions[file.mimetype] ?? '.img'}`,
      );
    },
  }),
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 10,
  },
  fileFilter: (_request, file, callback) => {
    if (!allowedImageTypes.has(file.mimetype)) {
      callback(
        new BadRequestException(
          'Поддерживаются изображения JPG, PNG, WEBP и GIF',
        ),
        false,
      );
      return;
    }

    callback(null, true);
  },
});

@Controller('news')
export class NewsController {
  constructor(private readonly newsService: NewsService) {}

  @Get()
  listPublished() {
    return this.newsService.listPublished();
  }

  @Get('featured')
  listFeatured() {
    return this.newsService.listFeatured();
  }

  @Get('manage')
  listForManagement(@Query('status') status?: string) {
    if (status && !['DRAFT', 'SCHEDULED', 'PUBLISHED'].includes(status)) {
      throw new BadRequestException('Неизвестный статус новости');
    }

    return this.newsService.listForManagement(
      status as 'DRAFT' | 'SCHEDULED' | 'PUBLISHED' | undefined,
    );
  }

  @Get('manage/:id')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.newsService.findOne(id);
  }

  @Patch(':id/featured')
  setFeatured(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SetNewsFeaturedDto,
  ) {
    return this.newsService.setFeatured(id, dto.isFeatured);
  }

  @Post()
  @UseInterceptors(imageUpload)
  create(
    @Body() dto: SaveNewsDto,
    @UploadedFiles() files?: UploadedNewsFile[],
  ) {
    return this.newsService.create(dto, files ?? []);
  }

  @Patch(':id')
  @UseInterceptors(imageUpload)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SaveNewsDto,
    @UploadedFiles() files?: UploadedNewsFile[],
  ) {
    return this.newsService.update(id, dto, files ?? []);
  }

  @Delete(':id')
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.newsService.remove(id);
  }
}