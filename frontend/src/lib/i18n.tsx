import React, { createContext, useContext, useState } from 'react';

export type UiLanguage = 'kn' | 'en';

interface LanguageContextValue {
  uiLang: UiLanguage;
  setUiLang: (lang: UiLanguage) => void;
  toggleUiLang: () => void;
  t: (kn: string, en: string) => string;
}

const LanguageContext = createContext<LanguageContextValue>({
  uiLang: 'kn',
  setUiLang: () => {},
  toggleUiLang: () => {},
  t: (kn) => kn,
});

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [uiLang, setUiLangState] = useState<UiLanguage>(() => {
    const saved = localStorage.getItem('bhaav_ui_lang');
    return saved === 'en' ? 'en' : 'kn';
  });

  const setUiLang = (lang: UiLanguage) => {
    setUiLangState(lang);
    localStorage.setItem('bhaav_ui_lang', lang);
  };

  const toggleUiLang = () => {
    setUiLang(uiLang === 'kn' ? 'en' : 'kn');
  };

  const t = (kn: string, en: string) => (uiLang === 'kn' ? kn : en);

  return (
    <LanguageContext.Provider value={{ uiLang, setUiLang, toggleUiLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}
