"use client";

import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";

type Theme = "light" | "dark";

function initialTheme(): Theme {
  if (typeof window === "undefined") return "light";
  const saved = window.localStorage.getItem("qp-theme");
  if (saved === "light" || saved === "dark") return saved;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export default function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>("light");

  useEffect(() => {
    const value = initialTheme();
    setTheme(value);
    document.documentElement.dataset.theme = value;
  }, []);

  function toggleTheme() {
    const value: Theme = theme === "light" ? "dark" : "light";
    setTheme(value);
    document.documentElement.dataset.theme = value;
    window.localStorage.setItem("qp-theme", value);
  }

  const isDark = theme === "dark";
  return <button type="button" onClick={toggleTheme} aria-label={`Use ${isDark ? "light" : "dark"} mode`} title={`Use ${isDark ? "light" : "dark"} mode`} className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-rule text-ink hover:border-ink">{isDark ? <Sun size={17} aria-hidden="true" /> : <Moon size={17} aria-hidden="true" />}</button>;
}
