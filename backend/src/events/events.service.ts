import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';

@Injectable()
export class EventsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    return this.prisma.event.findMany({
      orderBy: { startsAt: 'asc' },
      include: {
        type: true,
        _count: { select: { participants: true } },
      },
    });
  }

  async create(data: {
    title: string;
    description?: string;
    location?: string;
    points: number;
    startsAt: string;
    endsAt: string;
    typeId: string;
  }) {
    return this.prisma.event.create({
      data: {
        title: data.title,
        description: data.description,
        location: data.location,
        points: data.points,
        startsAt: new Date(data.startsAt),
        endsAt: new Date(data.endsAt),
        typeId: data.typeId,
        status: 'PREPARATION',
      },
    });
  }
  
  async getTypes() {
    return this.prisma.eventType.findMany();
  }
}