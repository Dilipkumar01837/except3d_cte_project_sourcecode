import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

type Theme = 'dark' | 'light';
const STORAGE_KEY = 'cte-theme';

export function ThemeSwitcher() {
  const [theme, setTheme] = useState<Theme>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY) === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });
  const [transition, setTransition] = useState<Theme | null>(null);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // The selected theme still works when storage is disabled.
    }
  }, [theme]);

  const toggle = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTransition(next);
    window.setTimeout(() => {
      setTheme(next);
      window.setTimeout(() => setTransition(null), 900);
    }, 360);
  };

  return (
    <>
      <button
        type="button"
        onClick={toggle}
        className="theme-toggle"
        aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
        title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
      >
        <span aria-hidden="true">{theme === 'dark' ? 'â˜¼' : 'â—'}</span>
        <span className="hidden sm:inline">{theme === 'dark' ? 'Light world' : 'Shadow world'}</span>
      </button>
      <AnimatePresence>
        {transition && (
          <motion.div
            key={transition}
            className={`theme-transition theme-transition-${transition}`}
            initial={{ clipPath: transition === 'dark' ? 'circle(0% at 100% 0%)' : 'circle(0% at 100% 0%)' }}
            animate={{ clipPath: 'circle(150% at 100% 0%)' }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.05, ease: [0.22, 1, 0.36, 1] }}
            aria-hidden="true"
          >
            {transition === 'dark' ? <span className="shadow-creature" /> : <span className="light-orb">âœ¦</span>}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

