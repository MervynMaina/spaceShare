import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const STORAGE_KEY = 'ss_theme';

const ThemeContext = createContext({
    theme: 'light',
    isDark: false,
    setTheme: () => { },
    toggleTheme: () => { },
});

const getInitialTheme = () => {
    if (typeof window === 'undefined') return 'light';
    try {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        if (saved === 'light' || saved === 'dark') return saved;
    } catch {
        // ignore storage errors
    }
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
};

export const ThemeProvider = ({ children }) => {
    const [theme, setThemeState] = useState(getInitialTheme);

    const applyTheme = useCallback((nextTheme) => {
        const resolved = nextTheme === 'dark' ? 'dark' : 'light';
        const root = document.documentElement;
        root.setAttribute('data-theme', resolved);
        root.setAttribute('data-bs-theme', resolved);

        const metaTheme = document.querySelector('meta[name="theme-color"]');
        if (metaTheme) {
            metaTheme.setAttribute('content', resolved === 'dark' ? '#0b1120' : '#0f766e');
        }
    }, []);

    useEffect(() => {
        applyTheme(theme);
        try {
            window.localStorage.setItem(STORAGE_KEY, theme);
        } catch {
            // ignore storage errors
        }
    }, [theme, applyTheme]);

    const setTheme = useCallback((next) => {
        setThemeState(next === 'dark' ? 'dark' : 'light');
    }, []);

    const toggleTheme = useCallback(() => {
        setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark'));
    }, []);

    const value = useMemo(
        () => ({
            theme,
            isDark: theme === 'dark',
            setTheme,
            toggleTheme,
        }),
        [theme, setTheme, toggleTheme]
    );

    return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export const useTheme = () => useContext(ThemeContext);

export const ThemeToggle = ({ className = '', size = 'sm' }) => {
    const { isDark, toggleTheme } = useTheme();
    return (
        <button
            type="button"
            onClick={toggleTheme}
            className={`btn btn-outline-secondary btn-${size} ss-theme-toggle ${className}`}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-pressed={isDark}
            title={isDark ? 'Light mode' : 'Dark mode'}
        >
            <span aria-hidden="true">{isDark ? '☀' : '☾'}</span>
            <span className="ss-theme-toggle-label">{isDark ? 'Light' : 'Dark'}</span>
        </button>
    );
};