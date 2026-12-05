import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateReviewDto } from './dto/create-review.dto.js';
import { UpdateReviewDto } from './dto/update-review.dto.js';

export const PUBLIC_REVIEW_USER_SELECT = {
  id: true,
  email: true,
  role: true,
} as const;

function normalizeComment(comment?: string | null): string | null | undefined {
  if (comment === undefined) return undefined;
  if (comment === null) return null;
  const trimmed = comment.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function computeRatingStats(ratings: number[]): {
  averageRating: number | null;
  reviewCount: number;
} {
  const reviewCount = ratings.length;
  if (reviewCount === 0) {
    return { averageRating: null, reviewCount: 0 };
  }
  const sum = ratings.reduce((acc, value) => acc + value, 0);
  return {
    averageRating: Math.round((sum / reviewCount) * 10) / 10,
    reviewCount,
  };
}

@Injectable()
export class ReviewsService {
  constructor(private readonly prisma: PrismaService) {}

  async findByBook(bookId: number) {
    const book = await this.prisma.book.findUnique({
      where: { id: bookId },
      select: { id: true },
    });

    if (!book) {
      throw new NotFoundException(`Book with ID ${bookId} not found`);
    }

    const reviews = await this.prisma.review.findMany({
      where: { bookId },
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: PUBLIC_REVIEW_USER_SELECT },
      },
    });

    const stats = computeRatingStats(reviews.map((review) => review.rating));

    return {
      bookId,
      ...stats,
      reviews,
    };
  }

  async findByUser(userId: number) {
    return this.prisma.review.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: {
        book: {
          include: {
            genre: true,
          },
        },
      },
    });
  }

  async create(userId: number, bookId: number, dto: CreateReviewDto) {
    const book = await this.prisma.book.findUnique({
      where: { id: bookId },
      select: { id: true },
    });

    if (!book) {
      throw new NotFoundException(`Book with ID ${bookId} not found`);
    }

    const existing = await this.prisma.review.findFirst({
      where: { userId, bookId },
      select: { id: true },
    });

    if (existing) {
      throw new ConflictException('You have already reviewed this book');
    }

    try {
      return await this.prisma.review.create({
        data: {
          userId,
          bookId,
          rating: dto.rating,
          comment: normalizeComment(dto.comment) ?? null,
        },
        include: {
          user: { select: PUBLIC_REVIEW_USER_SELECT },
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('You have already reviewed this book');
      }
      throw error;
    }
  }

  async update(
    reviewId: number,
    requester: { id: number; role: Role },
    dto: UpdateReviewDto,
  ) {
    if (dto.rating === undefined && dto.comment === undefined) {
      throw new BadRequestException(
        'Provide at least a rating or comment to update',
      );
    }

    const review = await this.prisma.review.findUnique({
      where: { id: reviewId },
    });

    if (!review) {
      throw new NotFoundException(`Review with ID ${reviewId} not found`);
    }

    if (review.userId !== requester.id) {
      throw new ForbiddenException('You can only edit your own review');
    }

    const data: Prisma.ReviewUpdateInput = {};
    if (dto.rating !== undefined) {
      data.rating = dto.rating;
    }
    if (dto.comment !== undefined) {
      data.comment = normalizeComment(dto.comment) ?? null;
    }

    return this.prisma.review.update({
      where: { id: reviewId },
      data,
      include: {
        user: { select: PUBLIC_REVIEW_USER_SELECT },
      },
    });
  }

  async remove(reviewId: number, requester: { id: number; role: Role }) {
    const review = await this.prisma.review.findUnique({
      where: { id: reviewId },
    });

    if (!review) {
      throw new NotFoundException(`Review with ID ${reviewId} not found`);
    }

    if (review.userId !== requester.id && requester.role !== Role.LIBRARIAN) {
      throw new ForbiddenException('Access denied');
    }

    return this.prisma.review.delete({
      where: { id: reviewId },
    });
  }
}
