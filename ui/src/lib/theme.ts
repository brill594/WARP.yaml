import { useEffect, useState } from "react";

export type ThemeMode = "light" | "dark";

const THEME_KEY = "warp.theme";

function readInitialTheme(): ThemeMode {
  try {
    const v = localStorage.getItem(THEME_KEY);
    if (v === "light" || v === "dark") return v;
  } catch {
    /* ignore */
  }
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function applyTheme(mode: ThemeMode) {
  const root = document.documentElement;
  root.classList.add("transitioning");
  root.classList.toggle("dark", mode === "dark");
  root.style.colorScheme = mode;
  window.setTimeout(() => root.classList.remove("transitioning"), 220);
}

export function useTheme() {
  const [theme, setTheme] = useState<ThemeMode>(readInitialTheme);

  useEffect(() => {
    applyTheme(theme);
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      /* ignore */
    }
  }, [theme]);

  const toggle = () => setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  return { theme, setTheme, toggle };
}
