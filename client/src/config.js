export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

/**
 * Derive a deterministic warm/editorial cover palette index from a genre or title.
 */
export function getCoverTheme(genreSlug = '', title = '') {
  const palette = ['emerald', 'amber', 'indigo', 'crimson', 'teal', 'plum'];
  const key = (genreSlug || title || 'book').toLowerCase();
  let hash = 0;
  for (let i = 0; i < key.length; i += 1) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return palette[hash % palette.length];
}
