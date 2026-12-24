import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './fonts.css';
import App from './page';
import './globals.css';
import { loadLang, setLang } from '@/lib/i18n';
import { loadTheme } from '@/lib/theme';
try {
  document.documentElement.classList.toggle(
    'dark',
    loadTheme(
      localStorage,
      window.matchMedia('(prefers-color-scheme: dark)').matches,
    ) === 'dark',
  );
} catch {
  /* Keep a usable light theme when browser storage access is denied. */
}
try {
  setLang(loadLang(localStorage));
} catch {
  /* English is the default when storage access is denied. */
}
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
