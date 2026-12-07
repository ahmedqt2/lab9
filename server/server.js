import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { randomBytes } from 'node:crypto';
import { Author } from './models/Author.js';
import { Book } from './models/Book.js';
import { User, emailPattern } from './models/User.js';
import { handleDatabaseError } from './dbErrors.js';
import { passwordError } from './passwords.js';
import { readConfig } from './config.js';
import { requireAuth, requireRole, unauthorized } from './middleware/auth.js';
import { requestLogger } from './middleware/requestLogger.js';
import { validateId } from './middleware/validateId.js';

let config;
try {
  config = readConfig();
  jwt.sign({ role: 'user' }, config.secret, { algorithm: 'HS256', expiresIn: config.expiresIn });
} catch (error) {
  console.error('Configuration error:', error.message);
  process.exit(1);
}
const dummyHash = await bcrypt.hash(randomBytes(24).toString('hex'), 12);

export const app = express();
app.use(requestLogger);
app.use(cors({
  origin: config.clientOrigin,
  exposedHeaders: ['X-Total-Count', 'WWW-Authenticate']
}));
app.use(express.json());

app.post('/api/auth/register', async (req, res, next) => {
  const { email, password } = req.body || {};
  if (typeof email !== 'string' || !emailPattern.test(email.trim())) {
    return res.status(400).json({ error: 'A valid email is required' });
  }
  const invalidPassword = passwordError(password);
  if (invalidPassword) return res.status(400).json({ error: invalidPassword });
  try {
    const passwordHash = await bcrypt.hash(password, 12);
    // Whitelist fields: role and owner supplied by the client are ignored.
    const user = await User.create({ email, passwordHash, role: 'user' });
    return res.status(201).json(user);
  } catch (error) {
    return handleDatabaseError(error, res, next);
  }
});

app.post('/api/auth/login', async (req, res, next) => {
  const { email, password } = req.body || {};
  if (typeof email !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ error: 'Email and password must be strings' });
  }
  if (Buffer.byteLength(password, 'utf8') > 72) {
    return res.status(400).json({ error: 'Password must contain at most 72 UTF-8 bytes' });
  }
  try {
    const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+passwordHash');
    const matches = await bcrypt.compare(password, user?.passwordHash || dummyHash);
    if (!user || !matches) return unauthorized(res);
    const token = jwt.sign({ role: user.role }, config.secret, {
      algorithm: 'HS256', subject: user.id, expiresIn: config.expiresIn,
    });
    return res.json({ token, user });
  } catch (error) {
    return next(error);
  }
});

// Prefix protection also covers routes added to these resources later.
app.use(['/api/books', '/api/authors', '/api/stats', '/api/me', '/api/crash'], requireAuth);
app.param('id', validateId);
app.get('/api/me', (req, res) => res.json(req.user));
app.get('/api/authors', async (req, res, next) => {
  try {
    const authors = await Author.find().sort({ name: 1 });
    return res.json(authors);
  } catch (error) {
    return handleDatabaseError(error, res, next);
  }
});

app.get('/api/authors/:id', async (req, res, next) => {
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
app.patch('/api/authors/:id', requireRole('admin'), async (req, res, next) => {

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
app.delete('/api/authors/:id', requireRole('admin'), async (req, res, next) => {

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
app.get('/api/books', async (req, res, next) => {
  const params = new URL(req.originalUrl, 'http://localhost').searchParams;
  const allowed = [
    'genre', 'read', 'author', 'tag', 'q', 'sort', 'order', 'limit', 'page'
  ];

  for (const key of params.keys()) {
    if (!allowed.includes(key)) {
      return res.status(400).json({ error: 'Unknown query parameter: ' + key });
    }
    if (params.getAll(key).length !== 1) {
      return res.status(400).json({ error: 'Repeated query parameter: ' + key });
    }
  }

  const filter = { owner: req.user._id };
  const genre = params.get('genre');
  const read = params.get('read');
  const author = params.get('author');
  const tag = params.get('tag');
  const q = params.get('q');
  const sort = params.get('sort') ?? 'createdAt';
  const order = params.get('order') ?? 'asc';
  const limitText = params.get('limit') ?? '10';
  const pageText = params.get('page') ?? '1';
  const limit = Number(limitText);
  const page = Number(pageText);

  if (genre !== null) {
    if (!Book.schema.path('genre').enumValues.includes(genre)) {
      return res.status(400).json({ error: 'Invalid genre' });
    }
    filter.genre = genre;
  }

  if (read !== null) {
    if (read !== 'true' && read !== 'false') {
      return res.status(400).json({ error: 'Read must be true or false' });
    }
    filter.read = read === 'true';
  }

  if (author !== null) {
    if (!mongoose.isObjectIdOrHexString(author)) {
      return res.status(400).json({ error: 'Invalid author id' });
    }
    filter.author = author;
  }

  if (tag !== null) {
    const normalizedTag = tag.trim().toLowerCase();
    if (normalizedTag.length < 1 || normalizedTag.length > 20) {
      return res.status(400).json({ error: 'Tag must contain 1 to 20 characters' });
    }
    filter.tags = normalizedTag;
  }

  if (q !== null) {
    const escaped = q.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&');
    filter.title = { $regex: escaped, $options: 'i' };
  }

  if (!['title', 'year', 'rating', 'createdAt'].includes(sort)) {
    return res.status(400).json({ error: 'Invalid sort field' });
  }

  if (order !== 'asc' && order !== 'desc') {
    return res.status(400).json({ error: 'Order must be asc or desc' });
  }

  if (!/^\d+$/.test(limitText) ||
      !Number.isSafeInteger(limit) || limit < 1 || limit > 50) {
    return res.status(400).json({ error: 'Limit must be an integer from 1 to 50' });
  }

  if (!/^\d+$/.test(pageText) ||
      !Number.isSafeInteger(page) || page < 1) {
    return res.status(400).json({ error: 'Page must be a positive integer' });
  }

  const skip = (page - 1) * limit;
  if (!Number.isSafeInteger(skip)) {
    return res.status(400).json({ error: 'Page is too large' });
  }

  const direction = order === 'asc' ? 1 : -1;

  try {
    const [books, total] = await Promise.all([
      Book.find(filter)
        .populate('author', 'name')
        .sort({ [sort]: direction, _id: direction })
        .skip(skip)
        .limit(limit)
        .exec(),
      Book.countDocuments(filter).exec()
    ]);

    res.set('X-Total-Count', String(total));
    return res.json(books);
  } catch (error) {
    return handleDatabaseError(error, res, next);
  }
});

app.get('/api/books/:id', async (req, res, next) => {

  try {
    const book = await Book.findOne({ _id: req.params.id, owner: req.user._id })
      .populate('author', 'name');

    if (!book) {
      return res.status(404).json({ error: 'Book not found' });
    }

    return res.json(book);
  } catch (error) {
    return handleDatabaseError(error, res, next);
  }
});
app.get('/api/stats', async (req, res, next) => {
  try {
    const books = await Book.find({ owner: req.user._id }).select('genre read rating');
    const rated = books.filter((book) => book.rating !== null);
    const read = books.filter((book) => book.read).length;
    const byGenre = {};

    for (const book of books) {
      byGenre[book.genre] = (byGenre[book.genre] || 0) + 1;
    }

    const averageRating = rated.length
      ? Number((rated.reduce((sum, book) => sum + book.rating, 0)
        / rated.length).toFixed(2))
      : null;

    return res.json({
      total: books.length,
      read,
      unread: books.length - read,
      averageRating,
      byGenre
    });
  } catch (error) {
    return handleDatabaseError(error, res, next);
  }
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
      owner: req.user._id,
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

  const body = req.body || {};

  try {
    const book = await Book.findOne({ _id: req.params.id, owner: req.user._id });

    if (!book) {
      return res.status(404).json({ error: 'Book not found' });
    }

    const replacement = new Book({
      owner: req.user._id,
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

  const body = req.body || {};

  try {
    const book = await Book.findOne({ _id: req.params.id, owner: req.user._id });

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

  try {
    const book = await Book.findOneAndDelete({ _id: req.params.id, owner: req.user._id });

    if (!book) {
      return res.status(404).json({ error: 'Book not found' });
    }

    return res.status(204).end();
  } catch (error) {
    return handleDatabaseError(error, res, next);
  }
});

// Required async-error demonstration, documented in the README.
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
  if (res.headersSent) return next(error);
  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Malformed JSON body' });
  }
  // Do not log error bodies, query values, passwords, hashes or bearer tokens.
  console.error('Request failed:', error.name);
  return res.status(500).json({ error: 'Something went wrong' });
});

try {
  await mongoose.connect(
    config.mongoUri,
    { serverSelectionTimeoutMS: 5000 }
  );

  await Author.init();
  await Book.init();
  await User.init();

  console.log('Connected to MongoDB');
} catch (error) {
  console.error('Database initialization failed:', error.message);
  process.exit(1);
}
export const server = app.listen(config.port, '127.0.0.1', (error) => {
  if (error) {
    console.error('Server failed to start:', error.message);
    process.exit(1);
  }

  console.log('Reading List API listening on http://localhost:' + server.address().port);
});
