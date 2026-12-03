import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BookingStatus, Prisma, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateBookingDto } from './dto/create-booking.dto.js';

const PUBLIC_USER_SELECT = {
  id: true,
  email: true,
  role: true,
} as const;

@Injectable()
export class BookingsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: number, dto: CreateBookingDto) {
    const start = new Date(dto.startTime);
    const end = new Date(dto.endTime);

    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      throw new BadRequestException('Invalid startTime or endTime');
    }

    if (end <= start) {
      throw new BadRequestException('endTime must be later than startTime');
    }

    const space = await this.prisma.space.findUnique({
      where: { id: dto.spaceId },
    });

    if (!space) {
      throw new NotFoundException(`Space with ID ${dto.spaceId} not found`);
    }

    const conflicting = await this.prisma.booking.findFirst({
      where: {
        spaceId: dto.spaceId,
        status: { not: BookingStatus.CANCELLED },
        startTime: { lt: end },
        endTime: { gt: start },
      },
    });

    if (conflicting) {
      throw new ConflictException(
        'This space is already booked for the selected time slot',
      );
    }

    return this.prisma.booking.create({
      data: {
        userId,
        spaceId: dto.spaceId,
        startTime: start,
        endTime: end,
        status: BookingStatus.CONFIRMED,
      },
      include: {
        space: true,
        user: { select: PUBLIC_USER_SELECT },
      },
    });
  }

  async findAll(query?: { spaceId?: number; status?: BookingStatus }) {
    const where: Prisma.BookingWhereInput = {};
    if (query?.spaceId !== undefined) {
      where.spaceId = query.spaceId;
    }
    if (query?.status !== undefined) {
      where.status = query.status;
    }

    return this.prisma.booking.findMany({
      where,
      orderBy: { startTime: 'desc' },
      include: {
        space: true,
        user: { select: PUBLIC_USER_SELECT },
      },
    });
  }

  async findByUser(userId: number) {
    return this.prisma.booking.findMany({
      where: { userId },
      orderBy: { startTime: 'asc' },
      include: {
        space: true,
      },
    });
  }

  async cancel(id: number, requester: { id: number; role: Role }) {
    const booking = await this.prisma.booking.findUnique({
      where: { id },
      include: { space: true },
    });

    if (!booking) {
      throw new NotFoundException(`Booking with ID ${id} not found`);
    }

    if (requester.role !== Role.LIBRARIAN && booking.userId !== requester.id) {
      throw new ForbiddenException('Access denied');
    }

    return this.prisma.booking.update({
      where: { id },
      data: { status: BookingStatus.CANCELLED },
      include: {
        space: true,
        user: { select: PUBLIC_USER_SELECT },
      },
    });
  }

  async findAllSpaces() {
    return this.prisma.space.findMany({
      orderBy: { id: 'asc' },
    });
  }
}
