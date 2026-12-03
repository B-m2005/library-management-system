import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { BookingsController } from './bookings.controller.js';
import { BookingsService } from './bookings.service.js';
import { SpacesController } from './spaces.controller.js';

@Module({
  imports: [AuthModule],
  controllers: [BookingsController, SpacesController],
  providers: [BookingsService],
})
export class BookingsModule {}
