export const lockedViewport =
  "width=device-width, initial-scale=1, minimum-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover";

export function isZoomShortcut(event: Pick<KeyboardEvent, "ctrlKey" | "metaKey" | "key" | "code">) {
  return (event.ctrlKey || event.metaKey) &&
    (["+", "-", "=", "0"].includes(event.key) ||
      ["NumpadAdd", "NumpadSubtract", "Numpad0"].includes(event.code));
}

export function installPageZoomGuards(target: Document) {
  const preventGesture = (event: Event) => event.preventDefault();
  const preventPinch = (event: TouchEvent) => {
    if (event.touches.length > 1) event.preventDefault();
  };
  const preventWheelZoom = (event: WheelEvent) => {
    if (event.ctrlKey || event.metaKey) event.preventDefault();
  };
  const preventKeyboardZoom = (event: KeyboardEvent) => {
    if (isZoomShortcut(event)) event.preventDefault();
  };
  const gestures = ["gesturestart", "gesturechange", "gestureend"];
  for (const name of gestures) target.addEventListener(name, preventGesture, { passive: false });
  target.addEventListener("touchstart", preventPinch, { passive: false });
  target.addEventListener("touchmove", preventPinch, { passive: false });
  target.addEventListener("wheel", preventWheelZoom, { passive: false });
  target.addEventListener("keydown", preventKeyboardZoom);
  return () => {
    for (const name of gestures) target.removeEventListener(name, preventGesture);
    target.removeEventListener("touchstart", preventPinch);
    target.removeEventListener("touchmove", preventPinch);
    target.removeEventListener("wheel", preventWheelZoom);
    target.removeEventListener("keydown", preventKeyboardZoom);
  };
}

/** Use an opaque computed CSS color: browser chrome cannot resolve CSS variables. */
export function syncPhoneTheme(drawer: HTMLElement | null, open: boolean) {
  const theme = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (!theme) return;
  const surface = open && drawer ? drawer : document.body;
  theme.content = getComputedStyle(surface).backgroundColor;
}