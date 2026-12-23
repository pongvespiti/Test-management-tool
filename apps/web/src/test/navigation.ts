import { afterEach } from '@jest/globals';

/** jsdom has no Navigation API. */
export interface MockNavigation {
  /** The Back button; `cancelable: false` = the person has not touched the page. */
  back: (options?: { cancelable?: boolean; sameDocument?: boolean }) => void;
  /** How many times Back went through. */
  left: number;
  /** Another navigation gets in first when the page wants to go on. */
  overtaken: boolean;
}

/** Puts a `window.navigation` in place until the test ends, whose Back a page can hold. */
export function mockNavigation(): MockNavigation {
  const key = 'before';
  const target = new EventTarget();
  const back: MockNavigation['back'] = ({ cancelable = true, sameDocument = true } = {}) => {
    const event = Object.assign(new Event('navigate', { cancelable }), {
      navigationType: 'traverse',
      destination: { key, sameDocument },
    });
    if (target.dispatchEvent(event)) mock.left += 1;
  };
  const mock: MockNavigation = { back, left: 0, overtaken: false };
  const traverseTo = () => {
    if (mock.overtaken) return { finished: Promise.reject(new Error('aborted')) };
    back();
    return { finished: Promise.resolve() };
  };
  Object.defineProperty(window, 'navigation', {
    configurable: true,
    value: Object.assign(target, { traverseTo }),
  });
  return mock;
}

afterEach(() => {
  Reflect.deleteProperty(window, 'navigation');
});
