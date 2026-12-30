import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';

import { ManagementController } from './management.controller.js';
import { AuditInterceptor } from './audit.interceptor.js';

@Module({
  imports: [
    JwtModule.register({}),
  ],

  controllers: [
    ManagementController,
  ],

  providers: [
    {
      provide: APP_INTERCEPTOR,
      useClass: AuditInterceptor,
    },
  ],
})
export class ManagementModule {}