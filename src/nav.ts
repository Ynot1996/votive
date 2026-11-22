import { churchById, DEFAULT_CHURCH, type ChurchId } from '../shared/churches.ts';
import { createStore } from './store.ts';

// The chosen place lives in the URL (?church=village), so links can be shared
// and the back button works. With no choice you land in the town; ?places
// shows the list of everywhere you can go.

function fromUrl(): ChurchId | null {
  const params = new URLSearchParams(location.search);
  if (params.has('places')) return null;
  return churchById(params.get('church'))?.id ?? DEFAULT_CHURCH;
}

export const nav = createStore<{ church: ChurchId | null }>({ church: fromUrl() });

export function goTo(church: ChurchId | null) {
  const url = new URL(location.href);
  url.searchParams.delete('church');
  url.searchParams.delete('places');
  if (church) url.searchParams.set('church', church);
  else url.searchParams.set('places', '');
  history.pushState(null, '', url);
  nav.set({ church });
}

window.addEventListener('popstate', () => nav.set({ church: fromUrl() }));

/** Read and remove a one-off query parameter (such as Stripe's ?purchase= on return). */
export function takeParam(name: string): string | null {
  const url = new URL(location.href);
  const value = url.searchParams.get(name);
  if (value !== null) {
    url.searchParams.delete(name);
    history.replaceState(null, '', url);
  }
  return value;
}
