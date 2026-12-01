import { useState } from 'react';
import { GENRES } from '../constants.js';

export default function BookForm({ book, authors, authorsLoading, busy, onSave, onCancel }) {
  const [form, setForm] = useState({
    title: book?.title || '',
    author: book?.author?.id || '',
    year: book?.year ?? new Date().getFullYear(),
    genre: book?.genre || 'other',
    read: book?.read ?? false,
    rating: book?.rating ?? '',
    tags: (book?.tags || []).join(', '),
  });

  function change(event) {
    const { name, value, checked, type } = event.target;
    setForm((previous) => ({
      ...previous,
      [name]: type === 'checkbox' ? checked : value,
      ...(name === 'read' && !checked ? { rating: '' } : {}),
    }));
  }

  async function submit(event) {
    event.preventDefault();
    await onSave({
      title: form.title,
      author: form.author,
      year: Number(form.year),
      genre: form.genre,
      read: form.read,
      rating: !form.read || form.rating === '' ? null : Number(form.rating),
      tags: form.tags.split(',').map((tag) => tag.trim()).filter(Boolean),
    });
  }

  return (
    <section className="form-panel" aria-labelledby="form-heading">
      <h2 id="form-heading">{book ? 'Edit book' : 'Add book'}</h2>
      <form onSubmit={submit}>
        <fieldset disabled={busy || authorsLoading}>
          <label htmlFor="title">Title</label>
          <input id="title" name="title" required maxLength={100} value={form.title} onChange={change} />
          <label htmlFor="book-author">Author</label>
          <select id="book-author" name="author" required value={form.author} onChange={change}>
            <option value="">Choose an author</option>
            {authors.map((author) => <option key={author.id} value={author.id}>{author.name}</option>)}
          </select>
          {!authorsLoading && authors.length === 0 && <p>Add an author below before adding a book.</p>}
          <div className="form-pair">
            <div>
              <label htmlFor="year">Year</label>
              <input id="year" name="year" type="number" required min="1000"
                max={new Date().getFullYear()} step="1" value={form.year} onChange={change} />
            </div>
            <div>
              <label htmlFor="book-genre">Genre</label>
              <select id="book-genre" name="genre" value={form.genre} onChange={change}>
                {GENRES.map((genre) => <option key={genre} value={genre}>{genre}</option>)}
              </select>
            </div>
          </div>
          <label htmlFor="book-tags">Tags</label>
          <input id="book-tags" name="tags" value={form.tags} onChange={change}
            placeholder="classic, favourite" aria-describedby="tags-help" />
          <small id="tags-help">Up to five tags, separated by commas.</small>
          <label className="checkbox-label">
            <input type="checkbox" name="read" checked={form.read} onChange={change} />
            {' '}I have read this book
          </label>
          <label htmlFor="form-rating">Rating</label>
          <select id="form-rating" name="rating" disabled={!form.read} value={form.rating} onChange={change}>
            <option value="">Not rated</option>
            {[1, 2, 3, 4, 5].map((rating) => <option key={rating} value={rating}>{rating} / 5</option>)}
          </select>
          <div className="form-actions">
            <button className="primary" type="submit" disabled={authors.length === 0}>
              {busy ? 'Saving...' : book ? 'Save changes' : 'Add book'}
            </button>
            {book && <button type="button" className="quiet" onClick={onCancel}>Cancel edit</button>}
          </div>
        </fieldset>
      </form>
    </section>
  );
}
