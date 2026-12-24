import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { tr } from '@/lib/i18n';
import { loadTheme, THEME_KEY, type Theme } from '@/lib/theme';
export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>(() =>
    document.documentElement.classList.contains('dark') ? 'dark' : 'light',
  );
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);
  useEffect(() => {
    const changed = (event: StorageEvent) => {
      if (event.key === THEME_KEY || event.key === null)
        setTheme(
          loadTheme(
            localStorage,
            window.matchMedia('(prefers-color-scheme: dark)').matches,
          ),
        );
    };
    window.addEventListener('storage', changed);
    return () => window.removeEventListener('storage', changed);
  }, []);
  const label =
    theme === 'light'
      ? tr('Switch to dark colours', 'Chuyển sang giao diện tối')
      : tr('Switch to light colours', 'Chuyển sang giao diện sáng');
  return (
    <button
      className="icon-button"
      aria-label={label}
      title={label}
      onClick={() => {
        const next = theme === 'light' ? 'dark' : 'light';
        setTheme(next);
        try {
          localStorage.setItem(THEME_KEY, next);
        } catch {
          /* The colours still change for this visit. */
        }
      }}
    >
      {theme === 'light' ? <Moon size={20} /> : <Sun size={20} />}
    </button>
  );
}
