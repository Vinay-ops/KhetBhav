// Translation runtime. `createTranslator(language)` returns a `t(key, params)`
// function with dot-path lookup, {placeholder} interpolation and an automatic
// fallback to English when a key is missing.

import en from './en';
import mr from './mr';
import hi from './hi';
import { DEFAULT_LANGUAGE } from '../constants/app';

export const dictionaries = { en, mr, hi };
export const SUPPORTED_LANGUAGES = Object.keys(dictionaries);

function resolve(dictionary, key) {
  if (!dictionary) return undefined;
  return key
    .split('.')
    .reduce((acc, part) => (acc && typeof acc === 'object' ? acc[part] : undefined), dictionary);
}

function interpolate(template, params) {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name) =>
    params[name] !== undefined && params[name] !== null ? String(params[name]) : match
  );
}

export function createTranslator(language = DEFAULT_LANGUAGE) {
  const dictionary = dictionaries[language] || dictionaries[DEFAULT_LANGUAGE];

  return function t(key, params) {
    const value = resolve(dictionary, key);
    if (typeof value === 'string') return interpolate(value, params);

    const fallback = resolve(dictionaries[DEFAULT_LANGUAGE], key);
    if (typeof fallback === 'string') return interpolate(fallback, params);

    return key;
  };
}
