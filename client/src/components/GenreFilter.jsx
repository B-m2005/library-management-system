import { useEffect, useId, useState } from 'react';
import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

/**
 * Genre dropdown filter backed by GET /genres.
 */
export default function GenreFilter({ value = '', onChange }) {
  const selectId = useId();
  const [genres, setGenres] = useState([]);

  useEffect(() => {
    const controller = new AbortController();

    axios
      .get(`${API_URL}/genres`, { signal: controller.signal })
      .then((res) => {
        const payload = res.data;
        const items = Array.isArray(payload) ? payload : (payload?.genres ?? payload?.data ?? []);
        setGenres(items);
      })
      .catch((err) => {
        if (!axios.isCancel(err) && err.name !== 'AbortError' && err.name !== 'CanceledError') {
          setGenres([]);
        }
      });

    return () => controller.abort();
  }, []);

  return (
    <div className="select-field">
      <label htmlFor={selectId} className="field-label">
        Genre
      </label>
      <select
        id={selectId}
        name="genreId"
        className="select-control"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">All genres</option>
        {genres.map((genre) => (
          <option key={genre.id} value={String(genre.id)}>
            {genre.name}
          </option>
        ))}
      </select>
    </div>
  );
}
