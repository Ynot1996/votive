import { churchById, type ChurchId } from '../shared/churches.ts';
import { createStore } from './store.ts';

// The chosen church lives in the URL (?church=village), so links can be shared
// and the browser's back button returns to the picker.

const fromUrl = (): ChurchId | null => churchById(new URLSearchParams(location.search).get('church'))?.id ?? null;

export const nav = createStore<{ church: ChurchId | null }>({ church: fromUrl() });

export function goTo(church: ChurchId | null) {
  const url = new URL(location.href);
  if (church) url.searchParams.set('church', church);
  else url.searchParams.delete('church');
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
