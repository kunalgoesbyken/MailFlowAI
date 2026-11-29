import { Moon, Sun, type LucideIcon } from 'lucide-react';
import { useTheme } from 'next-themes';

type ThemeToggle = { label: string; icon: LucideIcon; toggle: () => void };

export function useThemeToggle(): ThemeToggle {
  const { resolvedTheme, setTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  return {
    label: isDark ? 'Switch to light theme' : 'Switch to dark theme',
    icon: isDark ? Sun : Moon,
    toggle: () => setTheme(isDark ? 'light' : 'dark'),
  };
}
