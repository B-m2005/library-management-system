import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

describe('Transactional Library Endpoints (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  let patronToken: string;
  let librarianToken: string;
  let bookId: number;
  let spaceId: number;

  const unique = Date.now();
  const patronEmail = `patron_${unique}@test.local`;
  const librarianEmail = `librarian_${unique}@test.local`;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    await app.init();

    prisma = app.get(PrismaService);

    const patronRes = await request(app.getHttpServer())
      .post('/auth/register')
      .send({ email: patronEmail, password: 'password123', role: 'PATRON' })
      .expect(201);
    patronToken = patronRes.body.access_token;

    const librarianRes = await request(app.getHttpServer())
      .post('/auth/register')
      .send({ email: librarianEmail, password: 'password123', role: 'LIBRARIAN' })
      .expect(201);
    librarianToken = librarianRes.body.access_token;

    const book = await prisma.book.findFirstOrThrow();
    bookId = book.id;

    const space = await prisma.space.findFirstOrThrow();
    spaceId = space.id;
  });

  afterAll(async () => {
    await prisma.borrowRequest.deleteMany({
      where: { user: { email: { in: [patronEmail, librarianEmail] } } },
    });
    await prisma.booking.deleteMany({
      where: { user: { email: { in: [patronEmail, librarianEmail] } } },
    });
    await prisma.user.deleteMany({
      where: { email: { in: [patronEmail, librarianEmail] } },
    });
    await app.close();
  });

  it('creates borrow request, restricts admin routes to librarians, and computes late return fine', async () => {
    const createRes = await request(app.getHttpServer())
      .post('/borrow-requests')
      .set('Authorization', `Bearer ${patronToken}`)
      .send({
        bookIds: [bookId],
        pickupDate: '2026-12-01T09:00:00.000Z',
        dueDate: '2026-12-05T00:00:00.000Z',
      })
      .expect(201);

    expect(Array.isArray(createRes.body)).toBe(true);
    const requestId = createRes.body[0].id;

    await request(app.getHttpServer())
      .get('/borrow-requests')
      .set('Authorization', `Bearer ${patronToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .patch(`/borrow-requests/${requestId}`)
      .set('Authorization', `Bearer ${patronToken}`)
      .send({ status: 'APPROVED' })
      .expect(403);

    const listRes = await request(app.getHttpServer())
      .get('/borrow-requests')
      .set('Authorization', `Bearer ${librarianToken}`)
      .expect(200);
    expect(listRes.body.some((r: { id: number }) => r.id === requestId)).toBe(true);

    const approveRes = await request(app.getHttpServer())
      .patch(`/borrow-requests/${requestId}`)
      .set('Authorization', `Bearer ${librarianToken}`)
      .send({ status: 'APPROVED' })
      .expect(200);
    expect(approveRes.body.status).toBe('APPROVED');

    const returnRes = await request(app.getHttpServer())
      .patch(`/borrow-requests/${requestId}`)
      .set('Authorization', `Bearer ${librarianToken}`)
      .send({
        status: 'RETURNED',
        returnDate: '2026-12-08T10:00:00.000Z',
        ratePerDay: 2,
      })
      .expect(200);
    expect(returnRes.body.status).toBe('RETURNED');
    expect(returnRes.body.fineAmount).toBe(6);
  });

  it('creates a booking, rejects overlapping booking with 409 Conflict, and lets librarians list bookings', async () => {
    const first = await request(app.getHttpServer())
      .post('/bookings')
      .set('Authorization', `Bearer ${patronToken}`)
      .send({
        spaceId,
        startTime: '2026-12-20T10:00:00.000Z',
        endTime: '2026-12-20T11:00:00.000Z',
      })
      .expect(201);
    expect(first.body.status).toBe('CONFIRMED');

    await request(app.getHttpServer())
      .post('/bookings')
      .set('Authorization', `Bearer ${patronToken}`)
      .send({
        spaceId,
        startTime: '2026-12-20T10:30:00.000Z',
        endTime: '2026-12-20T11:30:00.000Z',
      })
      .expect(409);

    await request(app.getHttpServer())
      .get('/bookings')
      .set('Authorization', `Bearer ${patronToken}`)
      .expect(403);

    const adminList = await request(app.getHttpServer())
      .get('/bookings')
      .set('Authorization', `Bearer ${librarianToken}`)
      .expect(200);
    expect(adminList.body.some((b: { id: number }) => b.id === first.body.id)).toBe(true);
  });
});
