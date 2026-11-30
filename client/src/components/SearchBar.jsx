import { useEffect, useId, useRef, useState } from 'react';

/**
 * Debounced search input that calls `onSearch` after `delay` ms of inactivity.
 */
export default function SearchBar({ value = '', onSearch, delay = 300 }) {
  const inputId = useId();
  const [query, setQuery] = useState(value);
  const onSearchRef = useRef(onSearch);
  const isFirstRender = useRef(true);
  const skipNextDebounce = useRef(false);

  useEffect(() => {
    onSearchRef.current = onSearch;
  }, [onSearch]);

  // Keep local input synchronized when parent resets or updates `value` externally.
  useEffect(() => {
    setQuery((prev) => {
      if (prev === value) {
        return prev;
      }
      skipNextDebounce.current = true;
      return value;
    });
  }, [value]);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return undefined;
    }

    if (skipNextDebounce.current) {
      skipNextDebounce.current = false;
      return undefined;
    }

    const timer = setTimeout(() => {
      onSearchRef.current?.(query.trim());
    }, delay);

    return () => clearTimeout(timer);
  }, [query, delay]);

  function handleClear() {
    skipNextDebounce.current = true;
    setQuery('');
    onSearchRef.current?.('');
  }

  function handleKeyDown(event) {
    // Respect IME composition before acting on Enter.
    if (event.key === 'Enter' && !event.nativeEvent?.isComposing) {
      skipNextDebounce.current = true;
      onSearchRef.current?.(query.trim());
    }
  }

  return (
    <div className="search-field">
      <label htmlFor={inputId} className="field-label">
        Search catalog
      </label>
      <div className="search-input-wrap">
        <svg
          aria-hidden="true"
          className="search-input-wrap__icon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="11" cy="11" r="8" />
          <path d="m21 21-4.3-4.3" />
        </svg>
        <input
          id={inputId}
          name="search"
          type="search"
          className="search-input"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Search by title or author..."
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          enterKeyHint="search"
        />
        {query.length > 0 && (
          <button
            type="button"
            className="search-clear-btn"
            onClick={handleClear}
            aria-label="Clear search"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          </button>
        )}
      </div>
    </div>
  );
}
