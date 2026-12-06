import { test, expect } from 'bun:test';
import { isZoomShortcut, installPageZoomGuards } from './browser-display';

test('Page zoom in, zoom out and reset shortcuts are blocked', () => {
  for (const key of ['+', '-', '=', '0']) {
    expect(isZoomShortcut({ key, code: '', ctrlKey: true, metaKey: false })).toBe(true);
    expect(isZoomShortcut({ key, code: '', ctrlKey: false, metaKey: true })).toBe(true);
    expect(isZoomShortcut({ key, code: '', ctrlKey: false, metaKey: false })).toBe(false);
  }
  expect(isZoomShortcut({ key: 'c', code: 'KeyC', ctrlKey: true, metaKey: false })).toBe(false);
});

test('Pinch zoom is blocked while single-touch scrolling remains available', () => {
  const target = new EventTarget();
  const cleanup = installPageZoomGuards(target);
  for (const type of ['touchstart', 'touchmove']) {
    for (const count of [1, 2]) {
      const event = new Event(type, { cancelable: true });
      Object.defineProperty(event, 'touches', { value: Array(count).fill({}) });
      target.dispatchEvent(event);
      expect(event.defaultPrevented).toBe(count === 2);
    }
  }
  cleanup();
  const gesture = new Event('gesturestart', { cancelable: true });
  target.dispatchEvent(gesture);
  expect(gesture.defaultPrevented).toBe(false);
});

test('Modified wheel zoom is blocked without blocking ordinary scrolling', () => {
  const target = new EventTarget();
  const cleanup = installPageZoomGuards(target);
  for (const ctrlKey of [true, false]) {
    const event = new Event('wheel', { cancelable: true });
    Object.assign(event, { ctrlKey, metaKey: false });
    target.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(ctrlKey);
  }
  cleanup();
});