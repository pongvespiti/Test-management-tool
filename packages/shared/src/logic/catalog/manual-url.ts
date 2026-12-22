/** A link to a manual that may be opened from a page: http or https only, with a host. */
export function isCatalogManualUrl(raw: string): boolean {
  const text = raw.trim();
  if (!/^https?:\/\//i.test(text) || /\s/.test(text)) return false;
  return URL.canParse(text);
}
