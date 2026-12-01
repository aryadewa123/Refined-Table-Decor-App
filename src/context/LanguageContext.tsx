import { createContext, ReactNode, useCallback, useContext, useState } from 'react';
import { AtelierCopy, TRANSLATIONS } from '../i18n/translations';
import type { AtelierLanguage } from '../types';

interface LanguageContextValue {
  lang: AtelierLanguage;
  setLang: (lang: AtelierLanguage) => void;
  toggleLang: () => void;
  t: AtelierCopy;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<AtelierLanguage>('id');

  const toggleLang = useCallback(() => {
    setLang((prev) => (prev === 'id' ? 'en' : 'id'));
  }, []);

  return (
    <LanguageContext.Provider
      value={{
        lang,
        setLang,
        toggleLang,
        t: TRANSLATIONS[lang],
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within LanguageProvider');
  }
  return ctx;
}
