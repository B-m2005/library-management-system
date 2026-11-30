import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useState,
} from 'react';

export const READING_LIST_STORAGE_KEY = 'readingList';

const ReadingListContext = createContext(null);

export function getAccountStorageKey(user) {
  const identifier = user?.id ?? user?.email;
  return identifier ? `readingList_user_${identifier}` : null;
}

function readBooksFromStorage(key) {
  if (!key) return [];
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function mergeUniqueBooks(primary, secondary) {
  const seen = new Set();
  const merged = [];
  for (const book of [...primary, ...secondary]) {
    if (!book || book.id == null) continue;
    const key = String(book.id);
    if (!seen.has(key)) {
      seen.add(key);
      merged.push(book);
    }
  }
  return merged;
}

export function readingListReducer(state, action) {
  switch (action.type) {
    case 'ADD_BOOK': {
      const book = action.payload;
      if (!book || book.id == null) return state;
      const exists = state.items.some((item) => String(item.id) === String(book.id));
      if (exists) return state;
      return { ...state, items: [...state.items, book] };
    }
    case 'REMOVE_BOOK': {
      const targetId =
        typeof action.payload === 'object' && action.payload !== null
          ? action.payload.id
          : action.payload;
      return {
        ...state,
        items: state.items.filter((item) => String(item.id) !== String(targetId)),
      };
    }
    case 'CLEAR_LIST':
      return { ...state, items: [] };
    case 'MERGE_LIST': {
      const incoming = Array.isArray(action.payload) ? action.payload : [];
      return { ...state, items: mergeUniqueBooks(state.items, incoming) };
    }
    case 'SET_LIST': {
      const next = Array.isArray(action.payload) ? action.payload : [];
      return { ...state, items: mergeUniqueBooks(next, []) };
    }
    default:
      return state;
  }
}

function initReadingListState() {
  return {
    items: readBooksFromStorage(READING_LIST_STORAGE_KEY),
  };
}

function initAccountKey() {
  try {
    const rawUser = localStorage.getItem('auth_user');
    return rawUser ? getAccountStorageKey(JSON.parse(rawUser)) : null;
  } catch {
    return null;
  }
}

export function ReadingListProvider({ children }) {
  const [state, dispatch] = useReducer(readingListReducer, undefined, initReadingListState);
  const [accountKey, setAccountKey] = useState(initAccountKey);

  useEffect(() => {
    const serialized = JSON.stringify(state.items);
    localStorage.setItem(READING_LIST_STORAGE_KEY, serialized);
    if (accountKey) {
      localStorage.setItem(accountKey, serialized);
    }
  }, [state.items, accountKey]);

  const addBook = useCallback((book) => {
    dispatch({ type: 'ADD_BOOK', payload: book });
  }, []);

  const removeBook = useCallback((bookOrId) => {
    dispatch({ type: 'REMOVE_BOOK', payload: bookOrId });
  }, []);

  const clearList = useCallback(() => {
    dispatch({ type: 'CLEAR_LIST' });
  }, []);

  /**
   * Merge current guest localStorage items with any previously saved account items.
   */
  const mergeGuestListOnLogin = useCallback((user) => {
    const nextAccountKey = getAccountStorageKey(user);
    if (!nextAccountKey) return;

    const savedAccountBooks = readBooksFromStorage(nextAccountKey);
    const guestBooks = readBooksFromStorage(READING_LIST_STORAGE_KEY);
    const merged = mergeUniqueBooks(guestBooks, savedAccountBooks);

    setAccountKey(nextAccountKey);
    localStorage.setItem(nextAccountKey, JSON.stringify(merged));
    localStorage.setItem(READING_LIST_STORAGE_KEY, JSON.stringify(merged));
    dispatch({ type: 'SET_LIST', payload: merged });
  }, []);

  /**
   * Detach from account storage on logout while preserving account list for next sign-in.
   */
  const detachAccountList = useCallback(() => {
    setAccountKey(null);
    dispatch({ type: 'CLEAR_LIST' });
  }, []);

  const isInReadingList = useCallback(
    (bookId) => state.items.some((item) => String(item.id) === String(bookId)),
    [state.items],
  );

  const value = useMemo(
    () => ({
      items: state.items,
      books: state.items,
      count: state.items.length,
      dispatch,
      addBook,
      removeBook,
      clearList,
      mergeGuestListOnLogin,
      detachAccountList,
      isInReadingList,
    }),
    [
      state.items,
      addBook,
      removeBook,
      clearList,
      mergeGuestListOnLogin,
      detachAccountList,
      isInReadingList,
    ],
  );

  return <ReadingListContext.Provider value={value}>{children}</ReadingListContext.Provider>;
}

export function useReadingList() {
  const context = useContext(ReadingListContext);
  if (!context) {
    throw new Error('useReadingList must be used within a ReadingListProvider');
  }
  return context;
}
