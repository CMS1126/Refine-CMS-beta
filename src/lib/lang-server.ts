import "server-only";
import { cookies } from "next/headers";
import { getDictionary, LANG_COOKIE, Lang, normalizeLang } from "./i18n";

export async function getServerLang(): Promise<Lang> {
  const cookieStore = await cookies();
  return normalizeLang(cookieStore.get(LANG_COOKIE)?.value);
}

export async function getServerI18n() {
  const lang = await getServerLang();
  return { lang, t: getDictionary(lang) };
}
