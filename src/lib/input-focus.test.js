import { test, expect } from 'bun:test';
import { focusOpeningSurface, preventFocusRestore } from './input-focus';

test('Opening a surface focuses the surface instead of its input', () => {
  const OriginalElement = globalThis.HTMLElement;
  let surfaceFocus = 0;
  let inputFocus = 0;
  class Surface extends EventTarget {
    focus(options) {
      expect(options.preventScroll).toBe(true);
      surfaceFocus += 1;
    }
    querySelector() { return { focus() { inputFocus += 1; } }; }
  }
  globalThis.HTMLElement = Surface;
  try {
    const surface = new Surface();
    surface.addEventListener('open', focusOpeningSurface);
    const event = new Event('open', { cancelable: true });
    surface.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    expect(surfaceFocus).toBe(1);
    expect(inputFocus).toBe(0);
  } finally {
    globalThis.HTMLElement = OriginalElement;
  }
});

test('Closing an overlay does not automatically restore input focus', () => {
  const event = new Event('close', { cancelable: true });
  preventFocusRestore(event);
  expect(event.defaultPrevented).toBe(true);
});