import { useCallback, useEffect, useId, useState } from 'react';
import BookGrid from '../components/BookGrid.jsx';
import GenreFilter from '../components/GenreFilter.jsx';
import SearchBar from '../components/SearchBar.jsx';

/**
 * Patron-facing catalog landing page holding shared search, genre, and sort state.
 */
export default function HomePage() {
  const sortSelectId = useId();

  const [search, setSearch] = useState('');
  const [genreId, setGenreId] = useState('');
  const [sortBy, setSortBy] = useState('default');

  useEffect(() => {
    document.title = 'Library Catalog | Athenaeum';
  }, []);

  const handleSearch = useCallback((value) => {
    setSearch(value);
  }, []);

  const handleClearFilters = useCallback(() => {
    setSearch('');
    setGenreId('');
    setSortBy('default');
  }, []);

  const hasActiveControls = Boolean(search || genreId || sortBy !== 'default');

  return (
    <div className="catalog-page">
      <section className="catalog-hero">
        <p className="catalog-hero__eyebrow">Patron Catalog</p>
        <h1 className="catalog-hero__title">Discover our collection</h1>
        <p className="catalog-hero__subtitle">
          Browse available titles across genres, search by title or author, and inspect copy
          availability in real time.
        </p>
      </section>

      <div role="search" aria-label="Catalog search and filters" className="catalog-search-region">
        <form
          className="catalog-controls"
          aria-label="Filter and sort catalog"
          onSubmit={(event) => event.preventDefault()}
        >
          <SearchBar value={search} onSearch={handleSearch} />

          <GenreFilter value={genreId} onChange={setGenreId} />

          <div className="select-field">
            <label htmlFor={sortSelectId} className="field-label">
              Sort by
            </label>
            <select
              id={sortSelectId}
              name="sortBy"
              className="select-control"
              value={sortBy}
              onChange={(event) => setSortBy(event.target.value)}
            >
              <option value="default">Catalog default</option>
              <option value="title-asc">Title (A–Z)</option>
              <option value="title-desc">Title (Z–A)</option>
              <option value="author-asc">Author (A–Z)</option>
              <option value="author-desc">Author (Z–A)</option>
            </select>
          </div>

          {hasActiveControls && (
            <div className="controls-reset">
              <button
                type="button"
                className="btn btn--ghost"
                onClick={handleClearFilters}
              >
                Reset
              </button>
            </div>
          )}
        </form>
      </div>

      <BookGrid
        genreId={genreId}
        search={search}
        sortBy={sortBy}
        onClearFilters={handleClearFilters}
      />
    </div>
  );
}
