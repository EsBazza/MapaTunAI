// Server Components only: reads the language from the route (app/[lang]).
import { lang as rootLang } from 'next/root-params';
import { DEFAULT_LANG, hasLang, type Lang } from './config';
import { DICTIONARIES, type Dictionary } from './dictionaries';

export async function getLang(): Promise<Lang> {
  const value = await rootLang();
  return hasLang(value) ? value : DEFAULT_LANG;
}

export async function getDict(): Promise<Dictionary> {
  return DICTIONARIES[await getLang()];
}
