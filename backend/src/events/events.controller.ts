import {
  Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Req, UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import {
  AddEventTaskDto, CreateEventDto, CreateEventParticipantDto,
  SaveEventTypeRatingDto, SaveEventTypeDto, UpdateEventPointsDto, UpdateEventCoefficientsDto,
} from './dto/create-event.dto.js';
import { UpdateEventTaskDto } from './dto/update-event-task.dto.js';
import { EventsService } from './events.service.js';

type AuthRequest = { user: { id: string } };

@Controller('events')
export class EventsController {
  constructor(private readonly eventsService: EventsService) {}

  @Get('public')
  findPublic() {
    return this.eventsService.findPublic();
  }

  @Get()
  @UseGuards(AuthGuard('jwt'))
  findAll(@Req() req: AuthRequest) {
    return this.eventsService.findAll(req.user.id);
  }

  @Get('types')
  @UseGuards(AuthGuard('jwt'))
  getTypes(@Req() req: AuthRequest) {
    return this.eventsService.getTypes(req.user.id);
  }

  @Get('types/manage')
  @UseGuards(AuthGuard('jwt'))
  getManagedTypes(@Req() req: AuthRequest) {
    return this.eventsService.getManagedTypes(req.user.id);
  }

  @Post('types')
  @UseGuards(AuthGuard('jwt'))
  createType(@Req() req: AuthRequest, @Body() body: SaveEventTypeDto) {
    return this.eventsService.createType(req.user.id, body);
  }

  @Patch('types/:id')
  @UseGuards(AuthGuard('jwt'))
  updateType(
    @Req() req: AuthRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: SaveEventTypeDto,
  ) {
    return this.eventsService.updateType(req.user.id, id, body);
  }

  @Delete('types/:id')
  @UseGuards(AuthGuard('jwt'))
  archiveType(@Req() req: AuthRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.eventsService.archiveType(req.user.id, id);
  }

  @Patch('types/:id/restore')
  @UseGuards(AuthGuard('jwt'))
  restoreType(@Req() req: AuthRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.eventsService.restoreType(req.user.id, id);
  }

  @Get('access')
  @UseGuards(AuthGuard('jwt'))
  getAccess(@Req() req: AuthRequest) {
    return this.eventsService.getAccess(req.user.id);
  }

  @Patch('types/:id/rating')
  @UseGuards(AuthGuard('jwt'))
  saveTypeRating(
    @Req() req: AuthRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: SaveEventTypeRatingDto,
  ) {
    return this.eventsService.saveTypeRating(req.user.id, id, body);
  }

  @Get(':id')
  @UseGuards(AuthGuard('jwt'))
  findOne(@Req() req: AuthRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.eventsService.findOne(id, req.user.id);
  }

  @Post()
  @UseGuards(AuthGuard('jwt'))
  create(@Req() req: AuthRequest, @Body() body: CreateEventDto) {
    return this.eventsService.create(body, req.user.id);
  }

  @Delete(':id')
  @UseGuards(AuthGuard('jwt'))
  deleteEvent(@Req() req: AuthRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.eventsService.deleteEvent(req.user.id, id);
  }

  @Patch(':id/points')
  @UseGuards(AuthGuard('jwt'))
  updatePoints(@Req() req: AuthRequest, @Param('id', ParseUUIDPipe) id: string, @Body() body: UpdateEventPointsDto) {
    return this.eventsService.updatePoints(req.user.id, id, body.points);
  }

  @Patch(':id/coefficients')
  @UseGuards(AuthGuard('jwt'))
  updateCoefficients(
    @Req() req: AuthRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateEventCoefficientsDto,
  ) {
    return this.eventsService.updateCoefficients(req.user.id, id, body);
  }

  @Post(':id/rating/finalize')
  @UseGuards(AuthGuard('jwt'))
  finalizeRating(@Req() req: AuthRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.eventsService.finalizeRating(req.user.id, id);
  }

  @Post(':id/tasks')
  @UseGuards(AuthGuard('jwt'))
  async addTask(@Req() req: AuthRequest, @Param('id', ParseUUIDPipe) id: string, @Body() body: AddEventTaskDto) {
    await this.eventsService.assertCanEditTasks(req.user.id, id);
    return this.eventsService.addTask(id, body.title, body.dueAt);
  }

  @Patch(':id/tasks/:taskId')
  @UseGuards(AuthGuard('jwt'))
  async updateTask(@Req() req: AuthRequest, @Param('id', ParseUUIDPipe) id: string, @Param('taskId', ParseUUIDPipe) taskId: string, @Body() body: UpdateEventTaskDto) {
    await this.eventsService.assertCanEditTasks(req.user.id, id);
    return this.eventsService.updateTask(id, taskId, body);
  }

  @Delete(':id/tasks/:taskId')
  @UseGuards(AuthGuard('jwt'))
  async deleteTask(@Req() req: AuthRequest, @Param('id', ParseUUIDPipe) id: string, @Param('taskId', ParseUUIDPipe) taskId: string) {
    await this.eventsService.assertCanEditTasks(req.user.id, id);
    return this.eventsService.deleteTask(id, taskId);
  }

  @Post(':id/participants')
  @UseGuards(AuthGuard('jwt'))
  saveParticipant(@Req() req: AuthRequest, @Param('id', ParseUUIDPipe) id: string, @Body() body: CreateEventParticipantDto) {
    return this.eventsService.saveParticipant(id, body.activistId, body.contribution, body.eventRole, req.user.id);
  }

  @Delete(':id/participants/:activistId')
  @UseGuards(AuthGuard('jwt'))
  removeParticipant(@Req() req: AuthRequest, @Param('id', ParseUUIDPipe) id: string, @Param('activistId', ParseUUIDPipe) activistId: string) {
    return this.eventsService.removeParticipant(id, activistId, req.user.id);
  }
}
