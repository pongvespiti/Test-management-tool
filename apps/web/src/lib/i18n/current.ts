/** The language in use, for code that runs outside a component (messages, plural nouns). */
export type CurrentLocale = 'en' | 'th';

let current: CurrentLocale = 'en';

export const getCurrentLocale = (): CurrentLocale => current;
export const setCurrentLocale = (locale: CurrentLocale): void => {
  current = locale;
};
