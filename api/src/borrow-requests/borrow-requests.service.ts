import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BorrowStatus, Prisma, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateBorrowRequestDto } from './dto/create-borrow-request.dto.js';
import { UpdateBorrowRequestDto } from './dto/update-borrow-request.dto.js';
import {
  calculateFine,
  DEFAULT_FINE_RATE_PER_DAY,
} from './fine-calculator.js';

const DEFAULT_LOAN_DAYS = 14;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

const PUBLIC_USER_SELECT = {
  id: true,
  email: true,
  role: true,
} as const;

@Injectable()
export class BorrowRequestsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: number, dto: CreateBorrowRequestDto) {
    const requestedIds = dto.bookIds
      ? [...new Set(dto.bookIds)]
      : dto.bookId !== undefined
        ? [dto.bookId]
        : [];

    if (requestedIds.length === 0) {
      throw new BadRequestException(
        'Either bookId or a non-empty bookIds array must be provided',
      );
    }

    const pickupDate = dto.pickupDate ? new Date(dto.pickupDate) : undefined;
    const dueDate = dto.dueDate ? new Date(dto.dueDate) : undefined;
    const notes = dto.notes?.trim() || undefined;

    const created = await this.prisma.$transaction(async (tx) => {
      const books = await tx.book.findMany({
        where: { id: { in: requestedIds } },
      });

      const bookMap = new Map(books.map((book) => [book.id, book]));
      for (const id of requestedIds) {
        const book = bookMap.get(id);
        if (!book) {
          throw new NotFoundException(`Book with ID ${id} not found`);
        }
        if (book.availableCopies < 1) {
          throw new BadRequestException(
            `Book "${book.title}" currently has no available copies`,
          );
        }
      }

      const records = [];
      for (const id of requestedIds) {
        const record = await tx.borrowRequest.create({
          data: {
            userId,
            bookId: id,
            status: BorrowStatus.PENDING,
            pickupDate,
            dueDate,
            notes,
          },
          include: {
            book: true,
            user: { select: PUBLIC_USER_SELECT },
          },
        });
        records.push(record);
      }

      return records;
    });

    return dto.bookIds ? created : created[0];
  }

  async findAll(status?: BorrowStatus) {
    return this.prisma.borrowRequest.findMany({
      where: status ? { status } : undefined,
      orderBy: { createdAt: 'desc' },
      include: {
        book: true,
        user: { select: PUBLIC_USER_SELECT },
      },
    });
  }

  async findByUser(userId: number) {
    return this.prisma.borrowRequest.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: {
        book: true,
      },
    });
  }

  async findOne(id: number, requester: { id: number; role: Role }) {
    const request = await this.prisma.borrowRequest.findUnique({
      where: { id },
      include: {
        book: true,
        user: { select: PUBLIC_USER_SELECT },
      },
    });

    if (!request) {
      throw new NotFoundException(`Borrow request with ID ${id} not found`);
    }

    if (requester.role !== Role.LIBRARIAN && request.userId !== requester.id) {
      throw new ForbiddenException('Access denied');
    }

    return request;
  }

  async updateStatus(id: number, dto: UpdateBorrowRequestDto) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.borrowRequest.findUnique({
        where: { id },
        include: { book: true },
      });

      if (!existing) {
        throw new NotFoundException(`Borrow request with ID ${id} not found`);
      }

      if (
        existing.status === BorrowStatus.RETURNED &&
        dto.status !== BorrowStatus.RETURNED
      ) {
        throw new BadRequestException(
          'Cannot change status of an already returned borrow request',
        );
      }

      const isCurrentlyCheckedOut =
        existing.status === BorrowStatus.APPROVED ||
        existing.status === BorrowStatus.BORROWED;
      const willBeCheckedOut =
        dto.status === BorrowStatus.APPROVED ||
        dto.status === BorrowStatus.BORROWED;

      const data: Prisma.BorrowRequestUpdateInput = {
        status: dto.status,
      };

      if (dto.dueDate) {
        data.dueDate = new Date(dto.dueDate);
      }

      if (!isCurrentlyCheckedOut && willBeCheckedOut) {
        if (existing.book.availableCopies < 1) {
          throw new ConflictException(
            `No available copies remaining for "${existing.book.title}"`,
          );
        }

        await tx.book.update({
          where: { id: existing.bookId },
          data: { availableCopies: { decrement: 1 } },
        });

        if (!existing.dueDate && !dto.dueDate) {
          const now = new Date();
          const baseDate =
            existing.pickupDate && existing.pickupDate > now
              ? existing.pickupDate
              : now;
          data.dueDate = new Date(
            baseDate.getTime() + DEFAULT_LOAN_DAYS * MS_PER_DAY,
          );
        }
      }

      if (dto.status === BorrowStatus.RETURNED) {
        const rawReturn = dto.returnDate ?? dto.returnedAt;
        const returnDate = rawReturn ? new Date(rawReturn) : new Date();
        const effectiveDueDate = dto.dueDate
          ? new Date(dto.dueDate)
          : existing.dueDate;

        const fineAmount = effectiveDueDate
          ? calculateFine(
              effectiveDueDate,
              returnDate,
              dto.ratePerDay ?? DEFAULT_FINE_RATE_PER_DAY,
            )
          : 0;

        data.returnedAt = returnDate;
        data.fineAmount = fineAmount;

        if (
          isCurrentlyCheckedOut &&
          existing.book.availableCopies < existing.book.totalCopies
        ) {
          await tx.book.update({
            where: { id: existing.bookId },
            data: { availableCopies: { increment: 1 } },
          });
        }
      } else if (
        isCurrentlyCheckedOut &&
        dto.status === BorrowStatus.REJECTED &&
        existing.book.availableCopies < existing.book.totalCopies
      ) {
        await tx.book.update({
          where: { id: existing.bookId },
          data: { availableCopies: { increment: 1 } },
        });
      }

      return tx.borrowRequest.update({
        where: { id },
        data,
        include: {
          book: true,
          user: { select: PUBLIC_USER_SELECT },
        },
      });
    });
  }
}
