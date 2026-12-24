import { createContext, use } from 'react';
import type { Deck, Session, StudyData } from '@/lib/learning';
export type StartOptions = {
  mode: Session['mode'];
  count: number;
  random: boolean;
  minutes: number;
  reverse: boolean;
  onlyIds?: string[];
};
export type AppContextValue = {
  data: StudyData;
  /** Clock that ticks once a minute, so due counts stay right on an open page. */
  now: number;
  update: (recipe: (previous: StudyData) => StudyData) => boolean;
  addDeck: (deck: Deck) => boolean;
  start: (deck: Deck, options: StartOptions) => void;
  openImport: () => void;
  openCreate: () => void;
  askDelete: (id: string) => void;
  notify: (message: string) => void;
  exportBackup: () => void;
  importBackup: () => void;
};
export const AppContext = createContext<AppContextValue | null>(null);
export function useApp() {
  const value = use(AppContext);
  if (!value) throw new Error('AppContext is missing');
  return value;
}
