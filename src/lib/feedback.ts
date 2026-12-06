import {
  createBrowserFeedbackBackend,
  type FeedbackBackend,
  type FeedbackKind,
} from "./feedback-web-haptics.ts";
import { readBrandedPreference } from "./branding-storage";

export type { FeedbackKind } from "./feedback-web-haptics.ts";
export type FeedbackPreferences = { enabled: boolean; haptics: boolean; sounds: boolean };
export const feedbackStorageKey = "ommarce.feedback.v1";
export const defaultFeedbackPreferences: FeedbackPreferences = Object.freeze({
  enabled: true,
  haptics: true,
  sounds: true,
});

export function parseFeedbackPreferences(value: string | null): FeedbackPreferences {
  try {
    const parsed: unknown = JSON.parse(value ?? "null");
    if (!parsed || typeof parsed !== "object") return defaultFeedbackPreferences;
    const saved = parsed as Record<string, unknown>;
    return {
      enabled: typeof saved["enabled"] === "boolean" ? saved["enabled"] : true,
      haptics: typeof saved["haptics"] === "boolean" ? saved["haptics"] : true,
      sounds: typeof saved["sounds"] === "boolean" ? saved["sounds"] : true,
    };
  } catch {
    return defaultFeedbackPreferences;
  }
}

export function feedbackForNotice(message: string): FeedbackKind {
  if (
    /couldn[’']t|could not|failed|\berror\b|not enough|cannot|can[’']t|must be|do not match|does not match|already exists|already has|already out of stock|not changed|not allowed|read-only|protected|restricted/i.test(
      message,
    )
  )
    return "error";
  if (
    /^(choose|select|enter|add at least|check |record a partial|move .*before)|required|must |cannot exceed|offline|below |less than|between zero|non-zero|unique|managed by Ommarce/i.test(
      message,
    )
  )
    return "warning";
  if (
    /success|saved|updated|created|added|deleted|removed|recorded|restored|cancelled|changed|synced|turned off|reversed/i.test(
      message,
    )
  )
    return "success";
  return "notification";
}

const priorities: Record<FeedbackKind, number> = {
  interaction: 0,
  selection: 0,
  submit: 1,
  notification: 2,
  success: 2,
  warning: 3,
  error: 4,
};

export class FeedbackService {
  private preferences = defaultFeedbackPreferences;
  private listeners = new Set<() => void>();
  private backend?: FeedbackBackend;
  private storage?: Storage;
  private lastAt = -Infinity;
  private lastKind: FeedbackKind = "interaction";
  private generation = 0;

  private now: () => number;
  constructor(now: () => number = () => performance.now()) {
    this.now = now;
  }

  getSnapshot = () => this.preferences;
  getServerSnapshot = () => defaultFeedbackPreferences;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  connect(backend: FeedbackBackend, storage?: Storage) {
    this.backend = backend;
    this.storage = storage;
    try {
      this.replacePreferences(
        parseFeedbackPreferences(storage ? readBrandedPreference(storage, feedbackStorageKey) : null),
      );
    } catch {
      /* Restricted storage: retain defaults. */
    }
    return () => {
      this.stop();
      backend.destroy();
      if (this.backend === backend) {
        this.backend = undefined;
        this.storage = undefined;
      }
    };
  }

  replacePreferences(preferences: FeedbackPreferences) {
    this.stop();
    this.preferences = preferences;
    for (const listener of this.listeners) listener();
  }

  setPreferences = (patch: Partial<FeedbackPreferences>) => {
    this.replacePreferences({ ...this.preferences, ...patch });
    try {
      this.storage?.setItem(feedbackStorageKey, JSON.stringify(this.preferences));
    } catch {
      /* Keep settings usable without storage. */
    }
  };

  unlock = () => {
    if (this.preferences.enabled && this.preferences.sounds) this.backend?.unlock();
  };
  stop = () => {
    this.generation += 1;
    this.backend?.cancel();
  };

  play = (kind: FeedbackKind = "interaction") => {
    const backend = this.backend;
    if (
      !backend ||
      backend.isActive?.() === false ||
      !this.preferences.enabled ||
      (!this.preferences.haptics && !this.preferences.sounds)
    )
      return;
    const elapsed = this.now() - this.lastAt;
    // Coalesce click/change/submit and nested controls. Outcomes replace taps;
    // rapid repeats and lower priority cues never stack up.
    if (elapsed < 90 && priorities[kind] <= priorities[this.lastKind]) return;
    if (
      elapsed < 280 &&
      priorities[this.lastKind] >= 2 &&
      priorities[kind] <= priorities[this.lastKind]
    )
      return;
    this.stop();
    this.lastAt = this.now();
    this.lastKind = kind;
    const generation = this.generation;
    const fallback = () => {
      if (generation !== this.generation || !this.preferences.enabled) return;
      let physical = false;
      if (this.preferences.haptics) {
        try {
          physical = backend.vibrate(kind);
        } catch {
          /* Try sound if vibration is denied. */
        }
        if (!physical) {
          try {
            backend.legacy(kind);
          } catch {
            /* Unsupported browser control. */
          }
        }
      }
      if (!physical && this.preferences.sounds) backend.sound(kind);
    };
    if (this.preferences.haptics) {
      try {
        const native = backend.native(kind);
        if (typeof native === "boolean") {
          if (!native) fallback();
        } else
          void native.then((played) => {
            if (!played) fallback();
          }, fallback);
        return;
      } catch {
        /* Continue through browser and audio fallbacks. */
      }
    }
    fallback();
  };
}

export const feedback = new FeedbackService();

const controlSelector =
  'button, a[href], summary, select, input[type="button"], input[type="submit"], input[type="reset"], input[type="checkbox"], input[type="radio"], [role="button"], [role="tab"], [role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"], [role="option"], [role="switch"], [role="checkbox"], [role="radio"], [data-feedback]';
const selectionSelector =
  'select, input[type="checkbox"], input[type="radio"], input[type="range"], [role="slider"], [role="tab"], [role="option"], [role="radio"], [role="menuitemradio"]';
const announcementSelector = '[role="alert"], [role="status"], [data-feedback-result]';

export function installFeedback(doc: Document, win: Window) {
  let storage: Storage | undefined;
  try {
    storage = win.localStorage;
  } catch {
    /* Restricted storage. */
  }
  const disconnect = feedback.connect(createBrowserFeedbackBackend(win), storage);
  let pointerFeedbackControl: Element | null = null;
  let sliderDrag: { control: Element; pointerId: number; x: number; y: number } | null = null;
  const targetElement = (event: Event) => (event.target instanceof Element ? event.target : null);
  const muted = (element: Element) =>
    Boolean(
      element.closest(
        '[data-feedback="off"], [disabled], [aria-disabled="true"], [aria-busy="true"], [inert]',
      ),
    ) || element.matches(":disabled");
  const onGesture = (event: Event) => {
    if (event.isTrusted) feedback.unlock();
  };
  const onClick = (event: MouseEvent) => {
    if (!event.isTrusted || event.button !== 0) return;
    const control = targetElement(event)?.closest(controlSelector);
    if (!control || muted(control)) return;
    if (control === pointerFeedbackControl) {
      pointerFeedbackControl = null;
      return;
    }
    pointerFeedbackControl = null;
    const explicit = control.getAttribute("data-feedback");
    const kind =
      explicit && Object.hasOwn(priorities, explicit)
        ? (explicit as FeedbackKind)
        : control.matches(selectionSelector)
          ? "selection"
          : "interaction";
    feedback.play(kind);
  };
  const onPointerDown = (event: PointerEvent) => {
    onGesture(event);
    pointerFeedbackControl = null;
    sliderDrag = null;
    const control = targetElement(event)?.closest(
      '[aria-haspopup="menu"], [aria-haspopup="listbox"], [role="slider"], input[type="range"]',
    );
    if (event.isTrusted && event.button === 0 && control && !muted(control)) {
      pointerFeedbackControl = control;
      if (control.matches('[role="slider"], input[type="range"]'))
        sliderDrag = { control, pointerId: event.pointerId, x: event.clientX, y: event.clientY };
      feedback.play("selection");
    }
  };
  const onPointerMove = (event: PointerEvent) => {
    if (!event.isTrusted || !sliderDrag || sliderDrag.pointerId !== event.pointerId) return;
    if (!sliderDrag.control.isConnected || muted(sliderDrag.control)) {
      sliderDrag = null;
      return;
    }
    if (Math.hypot(event.clientX - sliderDrag.x, event.clientY - sliderDrag.y) < 8) return;
    sliderDrag.x = event.clientX;
    sliderDrag.y = event.clientY;
    feedback.play("selection");
  };
  const onPointerEnd = () => {
    sliderDrag = null;
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.repeat) return;
    onGesture(event);
    const control = targetElement(event)?.closest(
      `${selectionSelector}, [role="menuitem"], [role="menuitemcheckbox"], [role="menu"], [role="listbox"], [role="combobox"]`,
    );
    if (
      event.isTrusted &&
      control &&
      !muted(control) &&
      ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)
    )
      feedback.play("selection");
  };
  const onChange = (event: Event) => {
    const control = targetElement(event);
    if (event.isTrusted && control?.matches(selectionSelector) && !muted(control))
      feedback.play("selection");
  };
  const onSubmit = (event: SubmitEvent) => {
    const form = targetElement(event);
    if (event.isTrusted && form && !muted(form)) feedback.play("submit");
  };
  const onInvalid = (event: Event) => {
    const control = targetElement(event);
    if (event.isTrusted && control && !muted(control)) feedback.play("error");
  };
  const onStorage = (event: StorageEvent) => {
    if (event.key === feedbackStorageKey || event.key === null)
      feedback.replacePreferences(
        parseFeedbackPreferences(event.key === null ? null : event.newValue),
      );
  };
  const onVisibility = () => {
    if (doc.visibilityState !== "visible") feedback.stop();
  };

  const seen = new WeakMap<Element, string>();
  doc
    .querySelectorAll(announcementSelector)
    .forEach((el) => seen.set(el, el.textContent?.trim() ?? ""));
  const observer = new MutationObserver((records) => {
    if (doc.visibilityState !== "visible") return;
    const announcements = new Set<Element>();
    const collect = (node: Node) => {
      const element = node instanceof Element ? node : node.parentElement;
      if (!element) return;
      const parent = element.closest(announcementSelector);
      if (parent) announcements.add(parent);
      element.querySelectorAll(announcementSelector).forEach((el) => announcements.add(el));
    };
    for (const record of records) {
      collect(record.target);
      record.addedNodes.forEach(collect);
    }
    for (const element of announcements) {
      if (
        !element.isConnected ||
        element.closest(
          '[data-feedback-announcement="handled"], [aria-hidden="true"], [hidden], [aria-busy="true"], [data-feedback="off"]',
        )
      )
        continue;
      const text = element.textContent?.trim() ?? "";
      if (!text || seen.get(element) === text) continue;
      seen.set(element, text);
      if (
        /^(loading|saving|processing|syncing|signing in|changing password|looking at your records|summarizing)[.…\s]*$/i.test(
          text,
        )
      )
        continue;
      const explicit = element.getAttribute("data-feedback-result");
      feedback.play(
        explicit && Object.hasOwn(priorities, explicit)
          ? (explicit as FeedbackKind)
          : element.getAttribute("role") === "alert"
            ? "error"
            : feedbackForNotice(text),
      );
    }
  });
  observer.observe(doc.body, { childList: true, subtree: true, characterData: true });
  doc.addEventListener("pointerdown", onPointerDown, true);
  doc.addEventListener("pointermove", onPointerMove, { capture: true, passive: true });
  doc.addEventListener("pointerup", onPointerEnd, true);
  doc.addEventListener("pointercancel", onPointerEnd, true);
  doc.addEventListener("keydown", onKeyDown, true);
  doc.addEventListener("click", onClick, true);
  doc.addEventListener("change", onChange, true);
  doc.addEventListener("input", onChange, true);
  doc.addEventListener("submit", onSubmit, true);
  doc.addEventListener("invalid", onInvalid, true);
  doc.addEventListener("visibilitychange", onVisibility);
  win.addEventListener("storage", onStorage);
  win.addEventListener("pagehide", feedback.stop);
  return () => {
    observer.disconnect();
    doc.removeEventListener("pointerdown", onPointerDown, true);
    doc.removeEventListener("pointermove", onPointerMove, true);
    doc.removeEventListener("pointerup", onPointerEnd, true);
    doc.removeEventListener("pointercancel", onPointerEnd, true);
    doc.removeEventListener("keydown", onKeyDown, true);
    doc.removeEventListener("click", onClick, true);
    doc.removeEventListener("change", onChange, true);
    doc.removeEventListener("input", onChange, true);
    doc.removeEventListener("submit", onSubmit, true);
    doc.removeEventListener("invalid", onInvalid, true);
    doc.removeEventListener("visibilitychange", onVisibility);
    win.removeEventListener("storage", onStorage);
    win.removeEventListener("pagehide", feedback.stop);
    disconnect();
  };
}
