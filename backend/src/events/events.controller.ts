import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import {
  AddEventTaskDto,
  CreateEventDto,
  CreateEventParticipantDto,
} from './dto/create-event.dto.js';
import { UpdateEventTaskDto } from './dto/update-event-task.dto.js';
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

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.eventsService.findOne(id);
  }

  @Post()
  create(@Body() body: CreateEventDto) {
    return this.eventsService.create(body);
  }

  @Post(':id/tasks')
  addTask(@Param('id') id: string, @Body() body: AddEventTaskDto) {
    return this.eventsService.addTask(id, body.title, body.dueAt);
  }

  @Patch(':id/tasks/:taskId')
  updateTask(
    @Param('id') id: string,
    @Param('taskId') taskId: string,
    @Body() body: UpdateEventTaskDto,
  ) {
    return this.eventsService.updateTask(id, taskId, body);
  }

  @Delete(':id/tasks/:taskId')
  deleteTask(@Param('id') id: string, @Param('taskId') taskId: string) {
    return this.eventsService.deleteTask(id, taskId);
  }

  @Post(':id/participants')
  saveParticipant(
    @Param('id') id: string,
    @Body() body: CreateEventParticipantDto,
  ) {
    return this.eventsService.saveParticipant(
      id,
      body.activistId,
      body.contribution,
      body.eventRole,
    );
  }

  @Delete(':id/participants/:activistId')
  removeParticipant(
    @Param('id') id: string,
    @Param('activistId') activistId: string,
  ) {
    return this.eventsService.removeParticipant(id, activistId);
  }
}