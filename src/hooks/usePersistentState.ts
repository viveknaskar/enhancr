import { Dispatch, SetStateAction, useEffect, useRef, useState } from 'react';

/** Other sites share this one's storage on GitHub Pages, so keys carry the app's name. */
const PREFIX = 'enhancr:';

/** State kept in this browser between visits. Anything saved that isn't valid is ignored. */
export function usePersistentState<T>(
  key: string,
  initial: T,
  isValid: (saved: unknown) => saved is T,
): [T, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState<T>(() => {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(PREFIX + key) ?? 'null');
      return isValid(saved) ? saved : initial;
    } catch {
      return initial;
    }
  });

  const stored = useRef(value);
  useEffect(() => {
    if (stored.current === value) return; // Only choices people make are saved, not defaults
    stored.current = value;
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(value));
    } catch { /* Storage is blocked or full; the setting lasts for this visit. */ }
  }, [key, value]);

  return [value, setValue];
}
