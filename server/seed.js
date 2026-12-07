import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import { Author } from './models/Author.js';
import { Book } from './models/Book.js';
import { User } from './models/User.js';
import { passwordError } from './passwords.js';
import { seedAdministrator } from './seed-admin.js';

try {
  const invalid = passwordError(process.env.SEED_PASSWORD);

  if (invalid) {
    throw new Error('SEED_PASSWORD: ' + invalid);
  }

  await mongoose.connect(
    process.env.MONGODB_URI ||
      'mongodb://127.0.0.1:27017/readinglist',
    { serverSelectionTimeoutMS: 5000 }
  );

  await Author.init();
  await Book.init();
  await User.init();

  await Book.deleteMany({});
  await Author.deleteMany({});
  await User.deleteMany({});

  await Book.syncIndexes();

  const passwordHash = await bcrypt.hash(
    process.env.SEED_PASSWORD,
    12
  );

  const users = await User.create([
    { email: 'alice@example.com', passwordHash },
    { email: 'bob@example.com', passwordHash }
  ]);

  await seedAdministrator(
    'admin@example.com',
    process.env.SEED_PASSWORD
  );

  const authors = await Author.create([
    { name: 'Jane Austen', born: 1775 },
    { name: 'George Orwell', born: 1903 },
    { name: 'Stephen Hawking', born: 1942 },
    { name: 'J. R. R. Tolkien', born: 1892 }
  ]);

  const [austen, orwell, hawking, tolkien] = authors;

  const sampleBooks = [
    {
      title: 'Pride and Prejudice',
      author: austen._id,
      year: 1813,
      genre: 'fiction',
      read: true,
      rating: 5,
      tags: ['classic', 'romance']
    },
    {
      title: 'Emma',
      author: austen._id,
      year: 1815,
      genre: 'fiction'
    },
    {
      title: '1984',
      author: orwell._id,
      year: 1949,
      genre: 'fiction',
      read: true,
      rating: 4,
      tags: ['dystopia', 'politics']
    },
    {
      title: 'Animal Farm',
      author: orwell._id,
      year: 1945,
      genre: 'fiction'
    },
    {
      title: 'A Brief History of Time',
      author: hawking._id,
      year: 1988,
      genre: 'science',
      tags: ['space', 'physics']
    },
    {
      title: 'The Universe in a Nutshell',
      author: hawking._id,
      year: 2001,
      genre: 'science'
    },
    {
      title: 'The Hobbit',
      author: tolkien._id,
      year: 1937,
      genre: 'fantasy'
    },
    {
      title: 'The Fellowship of the Ring',
      author: tolkien._id,
      year: 1954,
      genre: 'fantasy'
    }
  ];

  const books = await Book.create(
    sampleBooks.map((book, index) => ({
      ...book,
      owner: users[index < 5 ? 0 : 1]._id
    }))
  );

  console.log(
    `Seeded 2 users, 1 administrator, ${authors.length} authors and ${books.length} books`
  );
} catch (error) {
  console.error('Seeding failed:', error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}