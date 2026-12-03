import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { BookingStatus, Role } from '@prisma/client';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { BookingsService } from './bookings.service.js';
import { CreateBookingDto } from './dto/create-booking.dto.js';

@Controller('bookings')
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @UseGuards(JwtAuthGuard)
  @Post()
  create(@Req() req: any, @Body() createDto: CreateBookingDto) {
    return this.bookingsService.create(req.user.id, createDto);
  }

  @UseGuards(JwtAuthGuard)
  @Get('my')
  findMine(@Req() req: any) {
    return this.bookingsService.findByUser(req.user.id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.LIBRARIAN)
  @Get()
  findAll(
    @Query('spaceId') spaceId?: string,
    @Query('status') status?: string,
  ) {
    let parsedSpaceId: number | undefined;
    if (spaceId !== undefined) {
      parsedSpaceId = Number(spaceId);
      if (!Number.isInteger(parsedSpaceId) || parsedSpaceId < 1) {
        throw new BadRequestException(`Invalid spaceId: ${spaceId}`);
      }
    }

    if (
      status &&
      !Object.values(BookingStatus).includes(status as BookingStatus)
    ) {
      throw new BadRequestException(`Invalid booking status: ${status}`);
    }

    return this.bookingsService.findAll({
      spaceId: parsedSpaceId,
      status: status as BookingStatus | undefined,
    });
  }

  @UseGuards(JwtAuthGuard)
  @Patch(':id/cancel')
  cancel(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
    return this.bookingsService.cancel(id, req.user);
  }
}
