import { useSyncExternalStore } from 'react';
/** Hash addresses work the same on the website and inside the desktop app, and
 * never hide a missing file behind a rewrite. */
export type Route =
  | { name: 'home' | 'library' | 'progress' | 'help' }
  | { name: 'review'; only?: 'hard' }
  | { name: 'deck' | 'cards' | 'match' | 'session'; id: string };
export function parseRoute(hash: string): Route {
  const [screen, id, sub] = hash.replace(/^#\/?/, '').split('/');
  if (screen === 'review')
    return id === 'hard'
      ? { name: 'review', only: 'hard' }
      : { name: 'review' };
  if (['library', 'progress', 'help'].includes(screen))
    return { name: screen as 'library' };
  if (
    (screen === 'deck' || screen === 'session') &&
    /^[\w-]{1,100}$/.test(id)
  ) {
    if (screen === 'session') return { name: 'session', id };
    if (sub === 'cards' || sub === 'match') return { name: sub, id };
    return { name: 'deck', id };
  }
  return { name: 'home' };
}
export function href(route: Route) {
  switch (route.name) {
    case 'home':
      return '#/';
    case 'cards':
    case 'match':
      return '#/deck/' + route.id + '/' + route.name;
    case 'deck':
    case 'session':
      return '#/' + route.name + '/' + route.id;
    case 'review':
      return route.only ? '#/review/hard' : '#/review';
    default:
      return '#/' + route.name;
  }
}
export function go(route: Route, replace = false) {
  const next = href(route);
  if (next === window.location.hash) return;
  if (replace) window.location.replace(next);
  else window.location.hash = next;
}
const subscribe = (changed: () => void) => {
  window.addEventListener('hashchange', changed);
  return () => window.removeEventListener('hashchange', changed);
};
export const useHash = () =>
  useSyncExternalStore(subscribe, () => window.location.hash);
