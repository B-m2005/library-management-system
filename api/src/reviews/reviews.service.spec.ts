import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { ReviewsService } from './reviews.service.js';

describe('ReviewsService', () => {
  const mockPrisma = {
    book: {
      findUnique: vi.fn(),
    },
    review: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
  };

  let service: ReviewsService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new ReviewsService(mockPrisma as any);
  });

  it('computes averageRating and reviewCount for a book', async () => {
    mockPrisma.book.findUnique.mockResolvedValueOnce({ id: 10 });
    mockPrisma.review.findMany.mockResolvedValueOnce([
      { id: 1, rating: 5, comment: 'Great', user: { id: 1, email: 'a@b.com', role: Role.PATRON } },
      { id: 2, rating: 4, comment: 'Nice', user: { id: 2, email: 'c@d.com', role: Role.PATRON } },
      { id: 3, rating: 4, comment: null, user: { id: 3, email: 'e@f.com', role: Role.PATRON } },
    ]);

    const result = await service.findByBook(10);

    expect(result.bookId).toBe(10);
    expect(result.reviewCount).toBe(3);
    expect(result.averageRating).toBe(4.3);
    expect(result.reviews).toHaveLength(3);
  });

  it('throws NotFoundException when fetching reviews for missing book', async () => {
    mockPrisma.book.findUnique.mockResolvedValueOnce(null);

    await expect(service.findByBook(999)).rejects.toThrow(NotFoundException);
  });

  it('throws ConflictException when user already reviewed the book', async () => {
    mockPrisma.book.findUnique.mockResolvedValueOnce({ id: 10 });
    mockPrisma.review.findFirst.mockResolvedValueOnce({ id: 7 });

    await expect(
      service.create(1, 10, { rating: 5, comment: 'Loved it' }),
    ).rejects.toThrow(ConflictException);

    expect(mockPrisma.review.create).not.toHaveBeenCalled();
  });

  it('trims comment and stores null for blank comment on create', async () => {
    mockPrisma.book.findUnique.mockResolvedValueOnce({ id: 10 });
    mockPrisma.review.findFirst.mockResolvedValueOnce(null);
    mockPrisma.review.create.mockResolvedValueOnce({
      id: 1,
      userId: 1,
      bookId: 10,
      rating: 4,
      comment: null,
    });

    await service.create(1, 10, { rating: 4, comment: '   ' });

    expect(mockPrisma.review.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          userId: 1,
          bookId: 10,
          rating: 4,
          comment: null,
        },
      }),
    );
  });

  it('throws ForbiddenException when another user tries to edit a review', async () => {
    mockPrisma.review.findUnique.mockResolvedValueOnce({
      id: 5,
      userId: 1,
      bookId: 10,
      rating: 4,
    });

    await expect(
      service.update(5, { id: 2, role: Role.LIBRARIAN }, { rating: 2 }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('throws BadRequestException when update has no fields', async () => {
    await expect(
      service.update(5, { id: 1, role: Role.PATRON }, {}),
    ).rejects.toThrow(BadRequestException);
  });

  it('allows author or librarian to delete a review, and blocks other patrons', async () => {
    mockPrisma.review.findUnique.mockResolvedValueOnce({
      id: 5,
      userId: 1,
      bookId: 10,
    });

    await expect(
      service.remove(5, { id: 2, role: Role.PATRON }),
    ).rejects.toThrow(ForbiddenException);

    mockPrisma.review.findUnique.mockResolvedValueOnce({
      id: 5,
      userId: 1,
      bookId: 10,
    });
    mockPrisma.review.delete.mockResolvedValueOnce({ id: 5 });

    await service.remove(5, { id: 99, role: Role.LIBRARIAN });
    expect(mockPrisma.review.delete).toHaveBeenCalledWith({ where: { id: 5 } });
  });
});
