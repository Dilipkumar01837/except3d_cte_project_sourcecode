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
      window.setTimeout(() => { setTransition(null); }, 900);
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
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          {theme === 'dark' ? <><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/></> : <path d="M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13Z"/>}
        </svg>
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
            {transition === 'dark' ? <span className="shadow-creature" /> : <span className="light-orb" />}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

