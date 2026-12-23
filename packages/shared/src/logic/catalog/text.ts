/** False for characters that the database refuses (NUL, half an emoji). */
export function hasSavableCharacters(value: string): boolean {
  return !/[\0\p{Surrogate}]/u.test(value);
}
