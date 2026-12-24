/** Interface language. English is the default; Vietnamese is one click away.
 * Copy stays next to the markup that uses it: tr('English', 'Tiếng Việt').
 */
export type Lang = 'en' | 'vi';
export const LANG_KEY = 'wordnest:lang';
let current: Lang = 'en';
const listeners = new Set<() => void>();
export const getLang = () => current;
export const tr = (en: string, vi: string) => (current === 'vi' ? vi : en);
/** Count with the right English plural; Vietnamese nouns do not change. */
export const count = (n: number, one: string, many: string, vi: string) =>
  current === 'vi' ? n + ' ' + vi : n + ' ' + (n === 1 ? one : many);
export const locale = () => (current === 'vi' ? 'vi-VN' : 'en-GB');
export function setLang(next: Lang, storage?: Pick<Storage, 'setItem'>) {
  current = next;
  try {
    storage?.setItem(LANG_KEY, next);
  } catch {
    /* The choice still applies until the page closes. */
  }
  for (const listener of listeners) listener();
}
export function loadLang(storage: Pick<Storage, 'getItem'>): Lang {
  try {
    return storage.getItem(LANG_KEY) === 'vi' ? 'vi' : 'en';
  } catch {
    return 'en';
  }
}
export function subscribeLang(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
