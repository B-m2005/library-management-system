import { BorrowStatus } from '@prisma/client';
import { BorrowRequestsService } from './borrow-requests.service.js';

describe('BorrowRequestsService', () => {
  const mockTx = {
    book: {
      findMany: vi.fn(),
      update: vi.fn(),
    },
    borrowRequest: {
      create: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
    },
  };

  const mockPrisma = {
    $transaction: vi.fn((cb: (tx: typeof mockTx) => Promise<unknown>) => cb(mockTx)),
    borrowRequest: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
    },
  };

  let service: BorrowRequestsService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new BorrowRequestsService(mockPrisma as any);
  });

  it('creates a borrow request for a single bookId', async () => {
    mockTx.book.findMany.mockResolvedValueOnce([
      { id: 10, title: 'Dune', availableCopies: 2, totalCopies: 3 },
    ]);
    mockTx.borrowRequest.create.mockResolvedValueOnce({
      id: 1,
      userId: 5,
      bookId: 10,
      status: BorrowStatus.PENDING,
    });

    const result = await service.create(5, { bookId: 10 });

    expect(result).toMatchObject({
      id: 1,
      userId: 5,
      bookId: 10,
      status: BorrowStatus.PENDING,
    });
  });

  it('computes fineAmount and restores availableCopies when returned late', async () => {
    mockTx.borrowRequest.findUnique.mockResolvedValueOnce({
      id: 1,
      userId: 5,
      bookId: 10,
      status: BorrowStatus.APPROVED,
      dueDate: new Date('2026-12-01T00:00:00.000Z'),
      book: { id: 10, title: 'Dune', availableCopies: 1, totalCopies: 3 },
    });
    mockTx.book.update.mockResolvedValueOnce({});
    mockTx.borrowRequest.update.mockImplementationOnce(({ data }) =>
      Promise.resolve({ id: 1, ...data }),
    );

    const updated = await service.updateStatus(1, {
      status: BorrowStatus.RETURNED,
      returnDate: '2026-12-05T12:00:00.000Z',
      ratePerDay: 2,
    });

    expect(mockTx.book.update).toHaveBeenCalledWith({
      where: { id: 10 },
      data: { availableCopies: { increment: 1 } },
    });
    expect(updated.fineAmount).toBe(8);
    expect(updated.status).toBe(BorrowStatus.RETURNED);
  });
});
