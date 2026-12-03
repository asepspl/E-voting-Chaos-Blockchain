"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import type { Theme } from "./SidebarLayout";

const ThemeContext = createContext<{
  globalTheme: Theme;
  setGlobalTheme: (t: Theme) => void;
}>({
  globalTheme: "light",
  setGlobalTheme: () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [globalTheme, setGlobalTheme] = useState<Theme>("light");

  useEffect(() => {
    const stored = localStorage.getItem("app_theme") as Theme;
    const initialTheme = (stored === "dark" || stored === "light") ? stored : "light";

    setGlobalTheme(initialTheme);

    if (initialTheme === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, []);

  const handleSetTheme = (t: Theme) => {
    setGlobalTheme(t);
    localStorage.setItem("app_theme", t);
    if (t === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  };

  return (
    <ThemeContext.Provider value={{ globalTheme, setGlobalTheme: handleSetTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export const useGlobalTheme = () => useContext(ThemeContext);
