import { WebHaptics, defaultPatterns, type Vibration } from "web-haptics";

export type FeedbackKind =
  "interaction" | "selection" | "submit" | "success" | "warning" | "error" | "notification";

export const feedbackPatterns: Record<FeedbackKind, readonly Vibration[]> = {
  interaction: defaultPatterns.light.pattern,
  selection: defaultPatterns.selection.pattern,
  submit: defaultPatterns.medium.pattern,
  success: defaultPatterns.success.pattern,
  warning: defaultPatterns.warning.pattern,
  error: defaultPatterns.error.pattern,
  notification: [{ duration: 100, intensity: 1 }],
};

// web-haptics 0.0.6 exposes sound only through debug mode, which also fires
// vibration and a synthetic WebKit switch. Isolate its audio engine so the two
// preferences remain independent. The exact dependency is pinned and tested.
// Never call trigger() on this instance: sound must not touch hardware or DOM.
type AudioEngine = {
  ensureAudio: () => Promise<void>;
  playClick: (intensity: number) => void;
  audioCtx: AudioContext | null;
  audioGain: GainNode | null;
};

export class WebHapticsAudio {
  private instance = new WebHaptics({ debug: true });
  private engine = this.instance as unknown as AudioEngine;
  private timers = new Set<ReturnType<typeof setTimeout>>();
  private generation = 0;
  private primed = false;

  async unlock() {
    this.primed = true;
    try {
      await this.engine.ensureAudio();
    } catch {
      // Retry autoplay restrictions on the next real user gesture.
    }
  }

  async play(pattern: readonly Vibration[]) {
    this.cancel();
    // Notifications before the first user gesture must stay silent, rather
    // than queuing behind autoplay and sounding much later on the first tap.
    if (!this.primed) return;
    const requestedAt = performance.now();
    const generation = this.generation;
    await this.unlock();
    if (
      generation !== this.generation ||
      this.engine.audioCtx?.state !== "running" ||
      performance.now() - requestedAt > 150
    )
      return;
    let offset = 0;
    for (const pulse of pattern) {
      offset += pulse.delay ?? 0;
      // Triple the previous browser sound level while keeping intensity normalized.
      const intensity = Math.min(1, (pulse.intensity ?? 0.5) * 0.6 * 3);
      const interval = 16 + (1 - (pulse.intensity ?? 0.5)) * 184;
      for (let elapsed = 0; elapsed < pulse.duration; elapsed += interval) {
        const click = () => {
          if (generation === this.generation) this.engine.playClick(intensity);
        };
        if (offset + elapsed === 0) click();
        else {
          const timer = setTimeout(() => {
            this.timers.delete(timer);
            click();
          }, offset + elapsed);
          this.timers.add(timer);
        }
      }
      offset += pulse.duration;
    }
  }

  cancel() {
    this.generation += 1;
    for (const timer of this.timers) clearTimeout(timer);
    this.timers.clear();
    if (this.engine.audioGain) this.engine.audioGain.gain.value = 0;
  }

  destroy() {
    this.cancel();
    this.primed = false;
    this.instance.destroy();
  }
}

type NativeCapacitor = {
  isNativePlatform?: () => boolean;
  isPluginAvailable?: (name: string) => boolean;
  nativePromise?: (plugin: string, method: string, options: object) => Promise<unknown>;
};
type HapticNavigator = Navigator & {
  playHaptics?: (effect: "tick" | "hint" | "edge" | "align", intensity: number) => void;
};

export interface FeedbackBackend {
  isActive?: () => boolean;
  native: (kind: FeedbackKind) => boolean | Promise<boolean>;
  vibrate: (kind: FeedbackKind) => boolean;
  legacy: (kind: FeedbackKind) => void;
  sound: (kind: FeedbackKind) => void;
  unlock: () => void;
  cancel: () => void;
  destroy: () => void;
}

export function createBrowserFeedbackBackend(win: Window): FeedbackBackend {
  const nav = win.navigator as HapticNavigator;
  const audio = new WebHapticsAudio();
  let legacy: WebHaptics | undefined;
  let vibrating = false;
  return {
    isActive: () => win.document.visibilityState === "visible",
    native(kind) {
      const capacitor = (win as Window & { Capacitor?: NativeCapacitor }).Capacitor;
      if (
        capacitor?.isNativePlatform?.() &&
        capacitor.isPluginAvailable?.("Haptics") &&
        capacitor.nativePromise
      ) {
        const outcome = kind === "success" || kind === "warning" || kind === "error";
        return capacitor
          .nativePromise(
            "Haptics",
            outcome ? "notification" : "impact",
            outcome ? { type: kind.toUpperCase() } : { style: "LIGHT" },
          )
          .then(
            () => true,
            () => false,
          );
      }
      if (typeof nav.playHaptics === "function") {
        nav.playHaptics(kind === "error" || kind === "warning" ? "edge" : "tick", 0.4);
        return true;
      }
      return false;
    },
    vibrate(kind) {
      // Desktop Chromium can expose vibrate() without a motor. Require touch
      // and coarse input capability instead of an OS/version string.
      if (
        typeof nav.vibrate !== "function" ||
        !nav.maxTouchPoints ||
        !win.matchMedia("(any-pointer: coarse)").matches
      )
        return false;
      const pattern: number[] = [];
      for (const pulse of feedbackPatterns[kind]) {
        if (pattern.length) pattern.push(pulse.delay ?? 0);
        pattern.push(Math.max(5, Math.round(pulse.duration * (pulse.intensity ?? 0.5))));
      }
      vibrating = nav.vibrate(pattern);
      return vibrating;
    },
    legacy(kind) {
      // Switch support cannot prove a synthetic click produced a physical tap
      // (restricted on newer iOS). Retain sound on this unverified path.
      if (typeof nav.vibrate === "function" || !("switch" in win.document.createElement("input")))
        return;
      legacy ??= new WebHaptics();
      void legacy.trigger(feedbackPatterns[kind].map((pulse) => ({ ...pulse }))).catch(() => {});
    },
    sound(kind) {
      void audio.play(feedbackPatterns[kind]).catch(() => {});
    },
    unlock() {
      void audio.unlock();
    },
    cancel() {
      audio.cancel();
      legacy?.cancel();
      if (vibrating) {
        try {
          nav.vibrate(0);
        } catch {
          /* Revoked permissions must not affect the app. */
        }
        vibrating = false;
      }
    },
    destroy() {
      audio.destroy();
      legacy?.destroy();
    },
  };
}
