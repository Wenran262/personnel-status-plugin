import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import zh from './locales/zh.json';
import en from './locales/en.json';
import jp from './locales/jp.json';

const supportedLanguages = ['zh', 'en', 'jp'];

export function initI18n(lang: 'zh' | 'en' | 'jp' = 'zh') {
  i18n.use(initReactI18next).init({
    resources: {
      zh: { translation: zh },
      en: { translation: en },
      jp: { translation: jp },
    },
    lng: lang,
    fallbackLng: 'zh',
    interpolation: { escapeValue: false },
  });
}
