import { Controller, Get, Patch, Body, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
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

  @Get('me/dashboard')
  @UseGuards(AuthGuard('jwt'))
  dashboard(@Req() request: { user: { id: string } }) {
    return this.usersService.dashboard(request.user.id);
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