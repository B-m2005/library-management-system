import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { PUBLIC_REVIEW_USER_SELECT } from '../reviews/reviews.service.js';
import { CreateBookDto } from './dto/create-book.dto.js';
import { UpdateBookDto } from './dto/update-book.dto.js';

@Injectable()
export class BooksService {
  constructor(private readonly prisma: PrismaService) {}

  async create(createBookDto: CreateBookDto) {
    const genre = await this.prisma.genre.findUnique({
      where: { id: createBookDto.genreId },
    });

    if (!genre) {
      throw new NotFoundException(`Genre with ID ${createBookDto.genreId} not found`);
    }

    const existing = await this.prisma.book.findUnique({
      where: { isbn: createBookDto.isbn },
    });

    if (existing) {
      throw new ConflictException('Book with this ISBN already exists');
    }

    const totalCopies = createBookDto.totalCopies ?? 1;

    return this.prisma.book.create({
      data: {
        title: createBookDto.title,
        author: createBookDto.author,
        isbn: createBookDto.isbn,
        description:
          createBookDto.description ??
          `${createBookDto.title} by ${createBookDto.author}.`,
        coverImage: createBookDto.coverImage,
        totalCopies,
        availableCopies: totalCopies,
        genreId: createBookDto.genreId,
      },
      include: {
        genre: true,
      },
    });
  }

  async findAll(query?: {
    genreId?: number;
    search?: string;
    page?: number;
    limit?: number;
  }) {
    const where: Prisma.BookWhereInput = {};

    if (query?.genreId) {
      where.genreId = Number(query.genreId);
    }

    if (query?.search) {
      where.OR = [
        { title: { contains: query.search, mode: 'insensitive' } },
        { author: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    const page = query?.page ? Math.max(1, Number(query.page)) : 1;
    const limit = query?.limit ? Math.max(1, Number(query.limit)) : 10;
    const skip = (page - 1) * limit;
    const take = limit;

    const books = await this.prisma.book.findMany({
      where,
      skip,
      take,
      include: {
        genre: true,
      },
    });

    if (books.length === 0) {
      return [];
    }

    const aggregates = await this.prisma.review.groupBy({
      by: ['bookId'],
      where: {
        bookId: { in: books.map((book) => book.id) },
      },
      _avg: { rating: true },
      _count: { rating: true },
    });

    const statsByBookId = new Map(
      aggregates.map((item) => [
        item.bookId,
        {
          averageRating:
            item._avg.rating !== null
              ? Math.round(item._avg.rating * 10) / 10
              : null,
          reviewCount: item._count.rating,
        },
      ]),
    );

    return books.map((book) => ({
      ...book,
      averageRating: statsByBookId.get(book.id)?.averageRating ?? null,
      reviewCount: statsByBookId.get(book.id)?.reviewCount ?? 0,
    }));
  }

  async findOne(id: number) {
    const book = await this.prisma.book.findUnique({
      where: { id },
      include: {
        genre: true,
        reviews: {
          orderBy: { createdAt: 'desc' },
          include: {
            user: {
              select: PUBLIC_REVIEW_USER_SELECT,
            },
          },
        },
      },
    });

    if (!book) {
      throw new NotFoundException(`Book with ID ${id} not found`);
    }

    const reviewCount = book.reviews.length;
    const averageRating =
      reviewCount > 0
        ? Math.round(
            (book.reviews.reduce((sum, review) => sum + review.rating, 0) /
              reviewCount) *
              10,
          ) / 10
        : null;

    return {
      ...book,
      averageRating,
      reviewCount,
    };
  }

  async update(id: number, updateBookDto: UpdateBookDto) {
    await this.findOne(id);

    if (updateBookDto.genreId) {
      const genre = await this.prisma.genre.findUnique({
        where: { id: updateBookDto.genreId },
      });
      if (!genre) {
        throw new NotFoundException(`Genre with ID ${updateBookDto.genreId} not found`);
      }
    }

    if (updateBookDto.isbn) {
      const existing = await this.prisma.book.findUnique({
        where: { isbn: updateBookDto.isbn },
      });
      if (existing && existing.id !== id) {
        throw new ConflictException('Book with this ISBN already exists');
      }
    }

    return this.prisma.book.update({
      where: { id },
      data: updateBookDto,
      include: {
        genre: true,
      },
    });
  }

  async remove(id: number) {
    await this.findOne(id);
    return this.prisma.book.delete({
      where: { id },
    });
  }
}
