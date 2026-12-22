/** Which control path a row is about: by the app or by the remote controller. */
import { CATALOG_CONTROL_PATHS, type CatalogControlPath } from '@tmt/shared';

const WORDS: Readonly<Record<CatalogControlPath, RegExp>> = {
  app: /\bapp(s|lications?)?\b|แอป(พลิเคชัน|พลิเคชั่น)?|แอพ(พลิเคชัน|พลิเคชั่น)?/g,
  remote: /\br\s*[/.-]?\s*c\b\.?|\bremotes?\b|รีโม[ทต]/g,
};
/** Words that may stand beside them without another meaning. */
const FILLERS =
  /\b(by|via|the|from|control(s|led|ler)?|physical|mobile|smart|phone|wireless|wired|handheld|ir)\b|ควบคุม|ด้วย|ผ่าน|ทาง|มือถือ|คอนโทรล/g;

const lower = (text: string) => text.normalize('NFKC').toLowerCase();

/** The path the text names; null when it names none or both. */
export function readControlPath(text: string): CatalogControlPath | null {
  const named = CATALOG_CONTROL_PATHS.filter((path) => lower(text).search(WORDS[path]) >= 0);
  return named.length === 1 ? named[0]! : null;
}

/** True when the text says a path and nothing else ("Physical R/C", but not "RC-01"). */
export function isOnlyControlPath(text: string): boolean {
  const path = readControlPath(text);
  if (!path) return false;
  const rest = lower(text).replace(WORDS[path], ' ').replace(FILLERS, ' ');
  return !/[\p{L}\p{N}]/u.test(rest);
}
