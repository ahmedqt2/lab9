import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import * as store from './booksStore.js';
import { Author } from './models/Author.js';
import { Book } from './models/Book.js';
import { handleDatabaseError } from './dbErrors.js';
import { validateId, validateQuery, selectBooks } from './validate.js';

export const app = express();
app.use((req, res, next) => {
  console.log(`${req.method} ${req.originalUrl}`);
  next();
});
app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173' }));
app.use(express.json());
app.get('/api/authors', async (req, res, next) => {
  try {
    const authors = await Author.find().sort({ name: 1 });
    return res.json(authors);
  } catch (error) {
    return handleDatabaseError(error, res, next);
  }
});

app.get('/api/authors/:id', async (req, res, next) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) {
    return res.status(400).json({ error: 'Invalid author id' });
  }
  try {
    const author = await Author.findById(req.params.id);

    if (!author) {
      return res.status(404).json({ error: 'Author not found' });
    }

    return res.json(author);
  } catch (error) {
    return handleDatabaseError(error, res, next);
  }
});

app.post('/api/authors', async (req, res, next) => {
  try {
    const author = await Author.create({
      name: req.body?.name,
      born: req.body?.born
    });

    return res
      .status(201)
      .location(`/api/authors/${author.id}`)
      .json(author);
  } catch (error) {
    return handleDatabaseError(error, res, next);
  }
});
app.patch('/api/authors/:id', async (req, res, next) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) {
    return res.status(400).json({ error: 'Invalid author id' });
  }

  try {
    const author = await Author.findById(req.params.id);

    if (!author) {
      return res.status(404).json({ error: 'Author not found' });
    }
    if (req.body?.name !== undefined) {
      author.name = req.body.name;
    }
    if (req.body?.born !== undefined) {
      author.born = req.body.born;
    }
    await author.save();
    return res.json(author);
  } catch (error) {
    return handleDatabaseError(error, res, next);
  }
});
app.delete('/api/authors/:id', async (req, res, next) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) {
    return res.status(400).json({ error: 'Invalid author id' });
  }

  try {
    const author = await Author.findById(req.params.id);

    if (!author) {
      return res.status(404).json({ error: 'Author not found' });
    }
    const hasBooks = await Book.exists({ author: author._id });

    if (hasBooks) {
      return res.status(409).json({
        error: 'Cannot delete an author who still has books'
      });
    }

    await author.deleteOne();
    return res.status(204).end();
  } catch (error) {
    return handleDatabaseError(error, res, next);
  }
});
app.get('/api/books', async (req, res) => {
  const query = validateQuery(req.originalUrl);
  if (query.error) return res.status(400).json({ error: query.error });
  const books = await store.getBooks();
  return res.json(selectBooks(books, query.value));
});

app.get('/api/books/:id', async (req, res, next) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) {
    return res.status(400).json({ error: 'Invalid book id' });
  }

  try {
    const book = await Book.findById(req.params.id)
      .populate('author', 'name');

    if (!book) {
      return res.status(404).json({ error: 'Book not found' });
    }

    return res.json(book);
  } catch (error) {
    return handleDatabaseError(error, res, next);
  }
});
app.get('/api/stats', async (req, res) => {
  return res.json(await store.getStats());
});

app.post('/api/books', async (req, res, next) => {
  const body = req.body || {};

  if (!mongoose.isObjectIdOrHexString(body.author)) {
    return res.status(400).json({ error: 'Invalid author id' });
  }

  try {
    const authorExists = await Author.exists({ _id: body.author });

    if (!authorExists) {
      return res.status(400).json({ error: 'Author does not exist' });
    }

    const book = await Book.create({
      title: body.title,
      author: body.author,
      year: body.year,
      genre: body.genre,
      read: body.read,
      rating: body.rating,
      tags: body.tags
    });

    await book.populate('author', 'name');

    return res
      .status(201)
      .location(`/api/books/${book.id}`)
      .json(book);
  } catch (error) {
    return handleDatabaseError(error, res, next);
  }
});
app.put('/api/books/:id', async (req, res, next) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) {
    return res.status(400).json({ error: 'Invalid book id' });
  }

  const body = req.body || {};

  try {
    const book = await Book.findById(req.params.id);

    if (!book) {
      return res.status(404).json({ error: 'Book not found' });
    }

    const replacement = new Book({
      title: body.title,
      author: body.author,
      year: body.year,
      genre: body.genre,
      read: body.read,
      rating: body.rating,
      tags: body.tags
    });

    await replacement.validate();

    const authorExists = await Author.exists({
      _id: replacement.author
    });

    if (!authorExists) {
      return res.status(400).json({ error: 'Author does not exist' });
    }

    const fields = [
      'title', 'author', 'year', 'genre', 'read', 'rating', 'tags'
    ];

    for (const field of fields) {
      book[field] = replacement[field];
    }

    await book.save();
    await book.populate('author', 'name');

    return res.json(book);
  } catch (error) {
    return handleDatabaseError(error, res, next);
  }
});
app.patch('/api/books/:id', async (req, res, next) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) {
    return res.status(400).json({ error: 'Invalid book id' });
  }

  const body = req.body || {};

  try {
    const book = await Book.findById(req.params.id);

    if (!book) {
      return res.status(404).json({ error: 'Book not found' });
    }

    if (body.author !== undefined) {
      if (!mongoose.isObjectIdOrHexString(body.author)) {
        return res.status(400).json({ error: 'Invalid author id' });
      }

      const authorExists = await Author.exists({ _id: body.author });

      if (!authorExists) {
        return res.status(400).json({ error: 'Author does not exist' });
      }
    }

    const fields = [
      'title', 'author', 'year', 'genre', 'read', 'rating', 'tags'
    ];

    for (const field of fields) {
      if (body[field] !== undefined) {
        book[field] = body[field];
      }
    }

    await book.save();
    await book.populate('author', 'name');

    return res.json(book);
  } catch (error) {
    return handleDatabaseError(error, res, next);
  }
});
app.delete('/api/books/:id', async (req, res, next) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) {
    return res.status(400).json({ error: 'Invalid book id' });
  }

  try {
    const book = await Book.findByIdAndDelete(req.params.id);

    if (!book) {
      return res.status(404).json({ error: 'Book not found' });
    }

    return res.status(204).end();
  } catch (error) {
    return handleDatabaseError(error, res, next);
  }
});// Required async-error demonstration, documented in the README.
app.get('/api/crash', async () => {
  throw new Error('Deliberate async failure for Assignment 9');
});

app.use('/api', async (req, res) => {
  return res.status(404).json({ error: 'Not found' });
});
app.use(async (req, res) => {
  return res.status(404).json({ error: 'Not found' });
});

// Four arguments let Express distinguish this from normal middleware.
app.use((error, req, res, next) => {
  console.error(error);
  if (res.headersSent) return next(error);
  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Malformed JSON body' });
  }
  return res.status(500).json({ error: 'Something went wrong' });
});

const port = process.env.PORT || 3000;

try {
  await mongoose.connect(
    process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/readinglist',
    { serverSelectionTimeoutMS: 5000 }
  );

  await Author.init();
  await Book.init();

  console.log('Connected to MongoDB');
} catch (error) {
  console.error('Database initialization failed:', error.message);
  process.exit(1);
}
export const server = app.listen(port, () => {
  console.log(
    `Reading List API listening on http://localhost:${server.address().port}`
  );
});
