import catalog from '@/i18n/uiCatalog.json';
import launchCatalog from '@/i18n/launchCatalog.json';
import publicCatalog from '@/i18n/publicCatalog.json';
import { paymentStatusTranslations } from '@/i18n/paymentStatus';
import { savedEntryTranslations } from '@/i18n/entryCatalog';
import { legalCompactCatalog } from '@/i18n/legalCompactCatalog';
import shootingStarCatalog from '@/i18n/shootingStarCatalog.json';
import newYearCatalog from '@/i18n/newYearCatalog.json';
import galaxyCatalog from '@/i18n/galaxyCatalog.json';
import futureCatalog from '@/i18n/futureCatalog.json';

const dictionaries: Record<string, Record<string, string>> = catalog;
const launchDictionaries: Record<string, Record<string, string>> = launchCatalog;
const publicDictionaries: Record<string, Record<string, string>> = publicCatalog;
export function savedUiTranslations(lang: string): Record<string, string> {
  const normalized = lang.toLowerCase();
  const fallback = normalized === 'pt' ? 'pt-br' : normalized === 'zh-tw' ? undefined : normalized.split('-')[0];
  const base = normalized.split('-')[0];
  return {
    ...(fallback ? dictionaries[fallback] : {}), ...dictionaries[normalized],
    ...launchDictionaries[base], ...launchDictionaries[normalized],
    ...publicDictionaries[base], ...publicDictionaries[normalized],
    ...legalCompactCatalog[base], ...legalCompactCatalog[normalized],
    ...(shootingStarCatalog as Record<string, Record<string, string>>)[base], ...(shootingStarCatalog as Record<string, Record<string, string>>)[normalized],
    ...(newYearCatalog as Record<string, Record<string, string>>)[base], ...(newYearCatalog as Record<string, Record<string, string>>)[normalized],
    ...(galaxyCatalog as Record<string, Record<string, string>>)[base], ...(galaxyCatalog as Record<string, Record<string, string>>)[normalized],
    ...(futureCatalog as Record<string, Record<string, string>>)[base], ...(futureCatalog as Record<string, Record<string, string>>)[normalized],
    ...paymentStatusTranslations(normalized),
    ...savedEntryTranslations(normalized),
  };
}

export function uiTranslation(source: string, lang: string): string {
  return savedUiTranslations(lang)[source] || source;
}

export function languageDirection(lang: string): 'rtl' | 'ltr' {
  return ['ar', 'he', 'fa', 'ur'].includes(lang.split('-')[0]) ? 'rtl' : 'ltr';
}