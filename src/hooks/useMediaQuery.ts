import { useEffect, useState } from 'react';

/** Whether a media query matches, also after it changes. */
export function useMediaQuery(media: string) {
  const [matches, setMatches] = useState(() => window.matchMedia(media).matches);
  useEffect(() => {
    const query = window.matchMedia(media);
    const sync = () => setMatches(query.matches);
    sync();
    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, [media]);
  return matches;
}
