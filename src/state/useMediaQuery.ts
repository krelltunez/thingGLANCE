import { useCallback, useSyncExternalStore } from 'react'

// Whether a media query matches, now and after every later resize. A foldable
// changes size in the middle of a session with nothing unmounted, so a width
// read once at mount stays wrong until the app is restarted: read it here.
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback((fn: () => void) => {
    const list = window.matchMedia(query)
    list.addEventListener('change', fn)
    return () => list.removeEventListener('change', fn)
  }, [query])
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches)
}
