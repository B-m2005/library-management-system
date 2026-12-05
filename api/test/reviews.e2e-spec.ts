import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

describe('Book Reviews Endpoints (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  let patron1Token: string;
  let patron2Token: string;
  let librarianToken: string;
  let bookId: number;

  const unique = Date.now();
  const patron1Email = `rev_patron1_${unique}@test.local`;
  const patron2Email = `rev_patron2_${unique}@test.local`;
  const librarianEmail = `rev_librarian_${unique}@test.local`;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    await app.init();

    prisma = app.get(PrismaService);

    const [p1, p2, lib] = await Promise.all([
      request(app.getHttpServer())
        .post('/auth/register')
        .send({ email: patron1Email, password: 'password123', role: 'PATRON' })
        .expect(201),
      request(app.getHttpServer())
        .post('/auth/register')
        .send({ email: patron2Email, password: 'password123', role: 'PATRON' })
        .expect(201),
      request(app.getHttpServer())
        .post('/auth/register')
        .send({
          email: librarianEmail,
          password: 'password123',
          role: 'LIBRARIAN',
        })
        .expect(201),
    ]);

    patron1Token = p1.body.access_token;
    patron2Token = p2.body.access_token;
    librarianToken = lib.body.access_token;

    const book = await prisma.book.findFirstOrThrow();
    bookId = book.id;
  });

  afterAll(async () => {
    await prisma.review.deleteMany({
      where: {
        user: { email: { in: [patron1Email, patron2Email, librarianEmail] } },
      },
    });
    await prisma.user.deleteMany({
      where: { email: { in: [patron1Email, patron2Email, librarianEmail] } },
    });
    await app.close();
  });

  it('supports creating, reading, updating, moderating, and aggregating book reviews', async () => {
    await request(app.getHttpServer())
      .post(`/books/${bookId}/reviews`)
      .send({ rating: 5, comment: 'Unauthenticated attempt' })
      .expect(401);

    await request(app.getHttpServer())
      .post(`/books/${bookId}/reviews`)
      .set('Authorization', `Bearer ${patron1Token}`)
      .send({ rating: 6, comment: 'Out of range' })
      .expect(400);

    const created1 = await request(app.getHttpServer())
      .post(`/books/${bookId}/reviews`)
      .set('Authorization', `Bearer ${patron1Token}`)
      .send({ rating: 5, comment: '  Captivating from start to finish.  ' })
      .expect(201);

    expect(created1.body.rating).toBe(5);
    expect(created1.body.comment).toBe('Captivating from start to finish.');
    expect(created1.body.user.email).toBe(patron1Email);
    expect(created1.body.user.password).toBeUndefined();

    await request(app.getHttpServer())
      .post(`/books/${bookId}/reviews`)
      .set('Authorization', `Bearer ${patron1Token}`)
      .send({ rating: 4, comment: 'Duplicate review' })
      .expect(409);

    const created2 = await request(app.getHttpServer())
      .post(`/books/${bookId}/reviews`)
      .set('Authorization', `Bearer ${patron2Token}`)
      .send({ rating: 4, comment: 'Strong world-building.' })
      .expect(201);

    const listRes = await request(app.getHttpServer())
      .get(`/books/${bookId}/reviews`)
      .expect(200);

    expect(listRes.body.bookId).toBe(bookId);
    expect(listRes.body.reviewCount).toBeGreaterThanOrEqual(2);
    expect(listRes.body.averageRating).not.toBeNull();
    expect(
      listRes.body.reviews.some(
        (r: { id: number; user?: { password?: string } }) =>
          r.id === created1.body.id && r.user?.password === undefined,
      ),
    ).toBe(true);

    const bookDetailRes = await request(app.getHttpServer())
      .get(`/books/${bookId}`)
      .expect(200);
    expect(bookDetailRes.body.reviewCount).toBeGreaterThanOrEqual(2);
    expect(Array.isArray(bookDetailRes.body.reviews)).toBe(true);

    await request(app.getHttpServer())
      .patch(`/reviews/${created1.body.id}`)
      .set('Authorization', `Bearer ${patron2Token}`)
      .send({ rating: 1 })
      .expect(403);

    const updated1 = await request(app.getHttpServer())
      .patch(`/reviews/${created1.body.id}`)
      .set('Authorization', `Bearer ${patron1Token}`)
      .send({ rating: 3, comment: 'Solid on reread.' })
      .expect(200);
    expect(updated1.body.rating).toBe(3);
    expect(updated1.body.comment).toBe('Solid on reread.');

    const myRes = await request(app.getHttpServer())
      .get('/reviews/my')
      .set('Authorization', `Bearer ${patron1Token}`)
      .expect(200);
    expect(
      myRes.body.some((r: { id: number; book?: { id: number } }) => r.id === created1.body.id && r.book?.id === bookId),
    ).toBe(true);

    await request(app.getHttpServer())
      .delete(`/reviews/${created1.body.id}`)
      .set('Authorization', `Bearer ${patron2Token}`)
      .expect(403);

    await request(app.getHttpServer())
      .delete(`/reviews/${created1.body.id}`)
      .set('Authorization', `Bearer ${librarianToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .delete(`/reviews/${created2.body.id}`)
      .set('Authorization', `Bearer ${patron2Token}`)
      .expect(200);
  });
});
