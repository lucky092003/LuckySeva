import { createContext, useCallback, useContext } from 'react';
import { hindiMessages } from './hi';

export type Language = 'en' | 'hi';
export type TranslationValues = Record<string, string | number>;

export function translate(language: Language, message: string, values?: TranslationValues): string {
  const text = language === 'hi' && Object.prototype.hasOwnProperty.call(hindiMessages, message)
    ? hindiMessages[message]
    : message;
  return values ? text.replace(/\{(\w+)\}/g, (placeholder, key: string) =>
    Object.prototype.hasOwnProperty.call(values, key) ? String(values[key]) : placeholder) : text;
}

export const LanguageContext = createContext({
  language: 'en' as Language,
  setLanguage: (_language: Language) => {},
});

export function useTranslation() {
  const { language, setLanguage } = useContext(LanguageContext);
  const t = useCallback((message: string, values?: TranslationValues) => translate(language, message, values), [language]);
  return { language, setLanguage, t };
}
