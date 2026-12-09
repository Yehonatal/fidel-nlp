"use client";

import { useState, useEffect } from "react";
import { Sun, Moon } from "lucide-react";

export function useTheme() {
  const [theme, setTheme] = useState<"light" | "dark">("dark");

  useEffect(() => {
    const updateLocalState = () => {
      const saved = localStorage.getItem("fidel-theme") as "light" | "dark" | null;
      if (saved) {
        setTheme(saved);
      } else {
        const isDark = document.documentElement.classList.contains("dark");
        setTheme(isDark ? "dark" : "light");
      }
    };

    updateLocalState();
    window.addEventListener("fidel-theme-changed", updateLocalState);
    return () => {
      window.removeEventListener("fidel-theme-changed", updateLocalState);
    };
  }, []);

  const toggleTheme = () => {
    const nextTheme = theme === "light" ? "dark" : "light";
    localStorage.setItem("fidel-theme", nextTheme);

    const root = document.documentElement;
    root.classList.add("no-transitions");

    if (nextTheme === "dark") {
      root.classList.add("dark");
      document.body.classList.add("dark");
      document.body.style.backgroundColor = "#080809";
      document.body.style.color = "#f4f4f5";
    } else {
      root.classList.remove("dark");
      document.body.classList.remove("dark");
      document.body.style.backgroundColor = "#fafaf9";
      document.body.style.color = "#111110";
    }

    window.requestAnimationFrame(() => {
      setTimeout(() => {
        root.classList.remove("no-transitions");
      }, 20);
    });

    window.dispatchEvent(new Event("fidel-theme-changed"));
  };

  return { theme, toggleTheme };
}

export default function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className="p-1 text-[#666661] dark:text-[#8e8e93] hover:text-[#111110] dark:hover:text-[#f4f4f5] cursor-pointer transition-colors duration-200"
      aria-label="Toggle light/dark theme"
    >
      {theme === "light" ? <Moon size={15} /> : <Sun size={15} />}
    </button>
  );
}
