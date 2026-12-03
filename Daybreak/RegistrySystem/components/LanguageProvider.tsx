"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import type { Language } from "@/constants/translations";
import { translations, type Translations } from "@/constants/translations";

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: Translations;
}

const LanguageContext = createContext<LanguageContextType>({
  language: "id",
  setLanguage: () => {},
  t: translations.id,
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguage] = useState<Language>("id");

  useEffect(() => {
    const stored = localStorage.getItem("app_language") as Language;
    const validLangs: Language[] = ["id", "en", "ms", "ko", "zh", "ar"];
    const initial = validLangs.includes(stored) ? stored : "id";
    setLanguage(initial);
  }, []);

  const handleSetLanguage = (lang: Language) => {
    setLanguage(lang);
    localStorage.setItem("app_language", lang);
  };

  return (
    <LanguageContext.Provider
      value={{
        language,
        setLanguage: handleSetLanguage,
        t: translations[language],
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export const useLanguage = () => useContext(LanguageContext);
