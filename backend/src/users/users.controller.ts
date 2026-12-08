import { Controller, Get, Patch, Body } from '@nestjs/common';
import { UsersService } from './users.service.js';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('pending')
  findPending() {
    return this.usersService.findPending();
  }

  @Patch('process-applications')
  processApplications(
    @Body() body: { approveIds: string[]; rejectIds: string[] },
  ) {
    return this.usersService.processApplications(
      body.approveIds || [],
      body.rejectIds || [],
    );
  }

  @Get('activists')
  findAllActivists() {
    return this.usersService.findAllActivists();
  }
  
  @Get('birthdays')
  findUpcomingBirthdays() {
    return this.usersService.findUpcomingBirthdays();
  }
}