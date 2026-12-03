import { ConflictException, BadRequestException } from '@nestjs/common';
import { BookingStatus } from '@prisma/client';
import { BookingsService } from './bookings.service.js';

describe('BookingsService', () => {
  const mockPrisma = {
    space: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
    },
    booking: {
      findFirst: vi.fn(),
      create: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
    },
  };

  let service: BookingsService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new BookingsService(mockPrisma as any);
  });

  it('throws ConflictException when prisma.booking.findFirst finds an overlapping booking', async () => {
    mockPrisma.space.findUnique.mockResolvedValueOnce({ id: 1, name: 'Room A' });
    mockPrisma.booking.findFirst.mockResolvedValueOnce({
      id: 99,
      spaceId: 1,
      status: BookingStatus.CONFIRMED,
    });

    await expect(
      service.create(1, {
        spaceId: 1,
        startTime: '2026-12-10T10:00:00.000Z',
        endTime: '2026-12-10T11:00:00.000Z',
      }),
    ).rejects.toThrow(ConflictException);

    expect(mockPrisma.booking.create).not.toHaveBeenCalled();
  });

  it('creates a booking when there is no overlap', async () => {
    mockPrisma.space.findUnique.mockResolvedValueOnce({ id: 1, name: 'Room A' });
    mockPrisma.booking.findFirst.mockResolvedValueOnce(null);
    mockPrisma.booking.create.mockResolvedValueOnce({
      id: 1,
      userId: 1,
      spaceId: 1,
      status: BookingStatus.CONFIRMED,
    });

    const result = await service.create(1, {
      spaceId: 1,
      startTime: '2026-12-10T10:00:00.000Z',
      endTime: '2026-12-10T11:00:00.000Z',
    });

    expect(mockPrisma.booking.findFirst).toHaveBeenCalledTimes(1);
    expect(mockPrisma.booking.create).toHaveBeenCalledTimes(1);
    expect(result.status).toBe(BookingStatus.CONFIRMED);
  });

  it('throws BadRequestException when endTime is not later than startTime', async () => {
    await expect(
      service.create(1, {
        spaceId: 1,
        startTime: '2026-12-10T11:00:00.000Z',
        endTime: '2026-12-10T10:00:00.000Z',
      }),
    ).rejects.toThrow(BadRequestException);
  });
});
