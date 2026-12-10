import { Controller, Get, Post, Body, UseGuards } from '@nestjs/common';
import { EventsService } from './events.service.js';

@Controller('events')
export class EventsController {
  constructor(private readonly eventsService: EventsService) {}

  @Get()
  findAll() {
    return this.eventsService.findAll();
  }

  @Get('types')
  getTypes() {
    return this.eventsService.getTypes();
  }

  @Post()
  create(@Body() body: any) {
    return this.eventsService.create(body);
  }
}