import { useState } from 'react';
import ErrorMessage from './ErrorMessage.jsx';

export default function AuthorManager({ authors, loading, error, busy, onAdd, onDelete, onRetry }) {
  const [name, setName] = useState('');
  const [born, setBorn] = useState('');

  async function submit(event) {
    event.preventDefault();
    const ok = await onAdd({
      name,
      ...(born === '' ? {} : { born: Number(born) }),
    });
    if (ok) {
      setName('');
      setBorn('');
    }
  }

  return (
    <section className="form-panel" aria-labelledby="authors-heading">
      <h2 id="authors-heading">Authors</h2>
      <form onSubmit={submit}>
        <fieldset disabled={busy}>
          <label htmlFor="author-name">Author name</label>
          <input id="author-name" required maxLength={100} value={name}
            onChange={(event) => setName(event.target.value)} />
          <label htmlFor="author-born">Birth year (optional)</label>
          <input id="author-born" type="number" min="1000" max={new Date().getFullYear()}
            step="1" value={born} onChange={(event) => setBorn(event.target.value)} />
          <button type="submit">{busy ? 'Saving...' : 'Add author'}</button>
        </fieldset>
      </form>
      <ErrorMessage error={error} onRetry={onRetry} />
      {loading && <p role="status">Loading authors...</p>}
      {!loading && !error && authors.length === 0 && <p>No authors yet.</p>}
      <ul className="author-list">
        {authors.map((author) => (
          <li key={author.id}>
            <span>{author.name}{author.born ? ' (' + author.born + ')' : ''}</span>
            <button type="button" className="quiet danger" disabled={busy || loading}
              aria-label={'Delete author ' + author.name} onClick={() => onDelete(author)}>
              Delete
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
