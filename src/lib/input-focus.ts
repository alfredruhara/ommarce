export function focusSurface(surface: HTMLElement | null) {
  surface?.focus({ preventScroll: true });
}

/** Keep opening focus on the surface, not a field that opens the keyboard. */
export function focusOpeningSurface(event: Event) {
  event.preventDefault();
  const surface = event.target;
  if (surface instanceof HTMLElement) focusSurface(surface);
}

/** Do not restore a previously focused input when an overlay closes. */
export function preventFocusRestore(event: Event) {
  event.preventDefault();
}
