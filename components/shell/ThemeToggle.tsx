"use client";

import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";

type Theme = "light" | "dark";

/** The pre-paint script in the locale layout sets data-theme first; this
 * reads it back so the icon matches what the reader already sees. */
function currentTheme(): Theme {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

export default function ThemeToggle({ labels }: { labels: { toLight: string; toDark: string } }) {
  const [theme, setTheme] = useState<Theme>("light");
  useEffect(() => setTheme(currentTheme()), []);

  function toggle() {
    const next: Theme = theme === "light" ? "dark" : "light";
    setTheme(next);
    document.documentElement.dataset.theme = next;
    try {
      window.localStorage.setItem("qp-theme", next);
    } catch {
      /* private mode: the choice lasts for this page only */
    }
  }

  const label = theme === "dark" ? labels.toLight : labels.toDark;
  return (
    <button type="button" onClick={toggle} aria-label={label} title={label} className="qp-iconbtn">
      {theme === "dark" ? <Sun size={17} aria-hidden="true" /> : <Moon size={17} aria-hidden="true" />}
    </button>
  );
}
