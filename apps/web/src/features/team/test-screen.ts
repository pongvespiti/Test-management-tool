/** The width of the window in tests (not shipped: only `*.test.tsx` files import this). */
export function setWidth(px: number): void {
  window.matchMedia = (query: string) =>
    ({
      matches: px >= Number(/min-width:\s*(\d+)px/.exec(query)?.[1] ?? Infinity),
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }) as unknown as MediaQueryList;
}
