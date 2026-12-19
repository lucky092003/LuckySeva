import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { LanguageContext } from './language';
import type { Language } from './language';

const storageKey = 'luckyseva.language';

function preferredLanguage(): Language {
  if (typeof window === 'undefined') return 'en';
  try {
    const stored = window.localStorage.getItem(storageKey);
    if (stored === 'hi' || stored === 'en') return stored;
  } catch {
    // Browsers can restrict storage on embedded pages.
  }
  return window.navigator.language.toLowerCase().split('-')[0] === 'hi' ? 'hi' : 'en';
}

export function LanguageProvider({ children, enabled = true }: { children: ReactNode; enabled?: boolean }) {
  const [preference, setLanguage] = useState(preferredLanguage);
  const language = enabled ? preference : 'en';
  useEffect(() => {
    document.documentElement.lang = language;
    if (enabled) {
      try {
        window.localStorage.setItem(storageKey, language);
      } catch {
        // Keep the session preference when persistence is unavailable.
      }
    }
  }, [enabled, language]);
  return <LanguageContext.Provider value={{ language, setLanguage }}>{children}</LanguageContext.Provider>;
}
