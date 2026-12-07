import { useEffect, useState } from 'react';
import * as booksApi from '../api/books.js';
import * as authorsApi from '../api/authors.js';
import Filters from '../components/Filters.jsx';
import Stats from '../components/Stats.jsx';
import BookForm from '../components/BookForm.jsx';
import BookList from '../components/BookList.jsx';
import AuthorManager from '../components/AuthorManager.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';

import { useAuth } from '../useAuth.js';

const PAGE_SIZE = 10;

export default function BooksPage() {
  const { user, logout } = useAuth();
  const [filters, setFilters] = useState({
    q: '', genre: '', read: '', author: '', sort: 'createdAt', order: 'asc',
  });
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [listState, setListState] = useState({ key: '', data: null, error: null });
  const [statsState, setStatsState] = useState({ revision: -1, data: null, error: null });
  const [authorsState, setAuthorsState] = useState({ revision: -1, data: [], error: null });
  const [actionError, setActionError] = useState(null);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(null);
  const [formKey, setFormKey] = useState(0);
  const listKey = JSON.stringify({ filters, page, revision });
  const loading = listState.key !== listKey;
  const books = listState.data?.books || [];
  const total = listState.data?.total || 0;
  const authors = authorsState.data;
  const authorsLoading = authorsState.revision !== revision;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  useEffect(() => {
    const controller = new AbortController();
    booksApi.listBooks({ ...filters, page, limit: PAGE_SIZE }, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        const lastPage = Math.max(1, Math.ceil(data.total / PAGE_SIZE));
        if (page > lastPage) {
          setPage(lastPage);
          return;
        }
        setListState({ key: listKey, data, error: null });
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setListState({ key: listKey, data: null, error });
        }
      });
    return () => controller.abort();
  }, [filters, page, revision, listKey]);

  useEffect(() => {
    const controller = new AbortController();
    booksApi.getStats(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setStatsState({ revision, data, error: null });
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setStatsState((previous) => ({ ...previous, revision, error }));
        }
      });
    return () => controller.abort();
  }, [revision]);

  useEffect(() => {
    const controller = new AbortController();
    authorsApi.listAuthors(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setAuthorsState({ revision, data, error: null });
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setAuthorsState((previous) => ({ ...previous, revision, error }));
        }
      });
    return () => controller.abort();
  }, [revision]);

  function refresh() {
    setRevision((value) => value + 1);
  }

  function changeFilters(next) {
    setFilters(next);
    setPage(1);
  }

  async function mutate(action, message) {
    if (busy) return false;
    setBusy(true);
    setActionError(null);
    setNotice('');
    try {
      await action();
      setNotice(message);
      refresh();
      return true;
    } catch (error) {
      setActionError(error);
      return false;
    } finally {
      setBusy(false);
    }
  }

  function resetForm() {
    setEditing(null);
    setFormKey((value) => value + 1);
  }

  async function save(body) {
    const ok = await mutate(
      () => editing ? booksApi.replaceBook(editing.id, body) : booksApi.addBook(body),
      editing ? 'Book updated.' : 'Book added to your shelf.',
    );
    if (ok) resetForm();
  }

  async function deleteBook(book) {
    const ok = await mutate(() => booksApi.removeBook(book.id), 'Deleted ' + book.title + '.');
    if (ok && editing?.id === book.id) resetForm();
  }

  async function deleteAuthor(author) {
    const ok = await mutate(() => authorsApi.removeAuthor(author.id), 'Deleted author ' + author.name + '.');
    if (ok) {
      setFilters((previous) => previous.author === author.id
        ? { ...previous, author: '' } : previous);
      setPage(1);
    }
  }

  return (
    <main className="app-shell">
      <header className="session-header">
        <div><h1>Reading List</h1><p>{user.email} <span className="role-badge">{user.role}</span></p></div>
        <button type="button" className="quiet" onClick={logout}>Log out</button>
      </header>
      <Stats stats={statsState.data} loading={statsState.revision !== revision}
        error={statsState.revision === revision ? statsState.error : null} onRetry={refresh} />
      <ErrorMessage error={actionError} />
      {notice && <p className="success action-message" role="status">{notice}</p>}
      <div className="content-grid">
        <section className="shelf" aria-labelledby="shelf-heading">
          <h2 id="shelf-heading">Books</h2>
          <Filters filters={filters} authors={authors} disabled={busy} onChange={changeFilters} />
          <p className="book-count">{total} matching books</p>
          <BookList books={books} loading={loading}
            error={listState.key === listKey ? listState.error : null}
            busy={busy} onRetry={refresh}
            onEdit={(book) => {
              setEditing(book);
              setFormKey((value) => value + 1);
              setActionError(null);
              setNotice('');
            }}
            onToggle={(book) => mutate(() => booksApi.patchBook(book.id, {
              read: !book.read, ...(book.read ? { rating: null } : {}),
            }), 'Reading status updated.')}
            onRate={(book, rating) => mutate(
              () => booksApi.patchBook(book.id, { rating }), 'Rating updated.',
            )}
            onDelete={deleteBook} />
          <nav className="pagination" aria-label="Book pages">
            <button type="button" disabled={loading || busy || page <= 1}
              onClick={() => setPage((value) => value - 1)}>Previous</button>
            <span aria-live="polite">Page {page} of {pages}</span>
            <button type="button" disabled={loading || busy || page >= pages}
              onClick={() => setPage((value) => value + 1)}>Next</button>
          </nav>
        </section>
        <aside className="sidebar">
          <BookForm key={formKey} book={editing} authors={authors}
            authorsLoading={authorsLoading} busy={busy} onSave={save} onCancel={resetForm} />
          <AuthorManager authors={authors} loading={authorsLoading} canManage={user.role === 'admin'}
            error={authorsState.revision === revision ? authorsState.error : null}
            busy={busy} onAdd={(body) => mutate(
              () => authorsApi.addAuthor(body), 'Author added.',
            )}
            onUpdate={(id, body) => mutate(() => authorsApi.updateAuthor(id, body), 'Author updated.')}
            onDelete={deleteAuthor} onRetry={refresh} />
        </aside>
      </div>
    </main>
  );
}
