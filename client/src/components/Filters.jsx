import { GENRES } from '../constants.js';

export default function Filters({ filters, authors, disabled, onChange }) {
  function change(event) {
    onChange({ ...filters, [event.target.name]: event.target.value });
  }

  return (
    <fieldset className="filters" disabled={disabled} aria-label="Find books">
      <label className="search-field">Search
        <input type="search" name="q" placeholder="Search titles..." value={filters.q} onChange={change} />
      </label>
      <label>Genre
        <select name="genre" value={filters.genre} onChange={change}>
          <option value="">All genres</option>
          {GENRES.map((genre) => <option key={genre} value={genre}>{genre}</option>)}
        </select>
      </label>
      <label>Reading status
        <select name="read" value={filters.read} onChange={change}>
          <option value="">All books</option>
          <option value="false">To read</option>
          <option value="true">Read</option>
        </select>
      </label>
      <label>Filter by author
        <select name="author" value={filters.author} onChange={change}>
          <option value="">All authors</option>
          {authors.map((author) => <option key={author.id} value={author.id}>{author.name}</option>)}
        </select>
      </label>
      <label>Sort by
        <select name="sort" value={filters.sort} onChange={change}>
          <option value="createdAt">Added order</option>
          <option value="title">Title</option>
          <option value="year">Year</option>
          <option value="rating">Rating</option>
        </select>
      </label>
      <label>Direction
        <select name="order" value={filters.order} onChange={change}>
          <option value="asc">Ascending</option>
          <option value="desc">Descending</option>
        </select>
      </label>
    </fieldset>
  );
}
