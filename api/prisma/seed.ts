import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

const connectionString =
  process.env.DATABASE_URL || 'postgresql://localhost:5432/library_db';
const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

async function main() {
  const genreNames = ['Fantasy', 'Science Fiction', 'Mystery', 'Biography'];
  const genres = await Promise.all(
    genreNames.map((name) => {
      const slug = name.toLowerCase().replace(/\s+/g, '-');
      return prisma.genre.upsert({
        where: { slug },
        update: { name },
        create: { name, slug },
      });
    }),
  );

  const sampleBooks = [
    // Fantasy
    { title: 'The Hobbit', author: 'J.R.R. Tolkien', genre: 'Fantasy', isbn: '9780547928227' },
    { title: 'The Fellowship of the Ring', author: 'J.R.R. Tolkien', genre: 'Fantasy', isbn: '9780547928210' },
    { title: 'The Name of the Wind', author: 'Patrick Rothfuss', genre: 'Fantasy', isbn: '9780756404741' },
    { title: 'A Game of Thrones', author: 'George R.R. Martin', genre: 'Fantasy', isbn: '9780553593716' },

    // Science Fiction
    { title: 'Dune', author: 'Frank Herbert', genre: 'Science Fiction', isbn: '9780441172719' },
    { title: 'Neuromancer', author: 'William Gibson', genre: 'Science Fiction', isbn: '9780441569595' },
    { title: 'Foundation', author: 'Isaac Asimov', genre: 'Science Fiction', isbn: '9780553293357' },
    { title: 'Fahrenheit 451', author: 'Ray Bradbury', genre: 'Science Fiction', isbn: '9781451673319' },

    // Mystery
    { title: 'The Big Sleep', author: 'Raymond Chandler', genre: 'Mystery', isbn: '9780394758282' },
    { title: 'The Hound of the Baskervilles', author: 'Arthur Conan Doyle', genre: 'Mystery', isbn: '9780486282145' },
    { title: 'And Then There Were None', author: 'Agatha Christie', genre: 'Mystery', isbn: '9780062073488' },
    { title: 'Gone Girl', author: 'Gillian Flynn', genre: 'Mystery', isbn: '9780307588371' },

    // Biography
    { title: 'Educated', author: 'Tara Westover', genre: 'Biography', isbn: '9780399590504' },
    { title: 'Steve Jobs', author: 'Walter Isaacson', genre: 'Biography', isbn: '9781451648539' },
    { title: 'Becoming', author: 'Michelle Obama', genre: 'Biography', isbn: '9781524763138' },
    { title: 'The Diary of a Young Girl', author: 'Anne Frank', genre: 'Biography', isbn: '9780553296983' },
  ];

  for (const book of sampleBooks) {
    const genre = genres.find((g) => g.name === book.genre);
    if (!genre) throw new Error(`Genre not found for ${book.title}`);
    await prisma.book.upsert({
      where: { isbn: book.isbn },
      update: {},
      create: {
        title: book.title,
        author: book.author,
        isbn: book.isbn,
        description: `${book.title} by ${book.author}.`,
        totalCopies: 3,
        availableCopies: 3,
        genreId: genre.id,
      },
    });
  }

  const spaces = [
    {
      name: 'Quiet Study Room A (1–2 people)',
      capacity: 2,
      description: 'Individual or paired quiet study room with desk power.',
    },
    {
      name: 'Collaborative Pod B (4–6 people)',
      capacity: 6,
      description: 'Group study pod equipped with whiteboard and display.',
    },
    {
      name: 'Media & Research Lab C (2–4 people)',
      capacity: 4,
      description: 'Workstation suite for media editing and archival research.',
    },
    {
      name: 'Sunlit Reading Alcove D (1 person)',
      capacity: 1,
      description: 'Window-side quiet reading alcove.',
    },
    {
      name: 'Seminar Conference Room E (8–12 people)',
      capacity: 12,
      description: 'Large meeting room for study groups and workshops.',
    },
  ];

  for (const space of spaces) {
    await prisma.space.upsert({
      where: { name: space.name },
      update: { capacity: space.capacity, description: space.description },
      create: space,
    });
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
