import assert from "node:assert/strict";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { WebHaptics, version } from "web-haptics";
import {
  FeedbackService,
  defaultFeedbackPreferences,
  feedbackForNotice,
  feedbackStorageKey,
  parseFeedbackPreferences,
} from "./feedback.ts";
import { createBrowserFeedbackBackend, WebHapticsAudio } from "./feedback-web-haptics.ts";

function setup(overrides = {}, storage) {
  const calls = [];
  let time = 1000;
  const backend = {
    native: (kind) => {
      calls.push(["native", kind]);
      return false;
    },
    vibrate: (kind) => {
      calls.push(["vibrate", kind]);
      return false;
    },
    legacy: (kind) => calls.push(["legacy", kind]),
    sound: (kind) => calls.push(["sound", kind]),
    unlock: () => calls.push(["unlock"]),
    cancel: () => {},
    destroy: () => calls.push(["destroy"]),
    ...overrides,
  };
  const service = new FeedbackService(() => time);
  const cleanup = service.connect(backend, storage);
  return {
    service,
    calls,
    cleanup,
    advance: (ms) => {
      time += ms;
    },
  };
}

test("defaults are enabled and saved preferences are validated", () => {
  for (const value of [null, "broken json", "[]", "null", "42"])
    assert.deepEqual(parseFeedbackPreferences(value), defaultFeedbackPreferences);
  assert.deepEqual(
    parseFeedbackPreferences(
      '{"enabled":false,"haptics":"false","sounds":false,"records":["discard"]}',
    ),
    { enabled: false, haptics: true, sounds: false },
  );
});

test("native feedback has priority over vibration and sound", () => {
  const { service, calls } = setup({ native: () => true });
  service.play("success");
  assert.deepEqual(calls, []);
});

test("accepted browser vibration suppresses audio", () => {
  const { service, calls } = setup({ vibrate: () => true });
  service.play("interaction");
  assert.deepEqual(calls, [["native", "interaction"]]);
});

test("unsupported devices receive tactile sound", () => {
  const { service, calls } = setup();
  service.play("selection");
  assert.deepEqual(calls, [
    ["native", "selection"],
    ["vibrate", "selection"],
    ["legacy", "selection"],
    ["sound", "selection"],
  ]);
});

test("sound-only mode never calls any physical haptics path", () => {
  const { service, calls } = setup();
  service.setPreferences({ haptics: false });
  service.play("error");
  assert.deepEqual(calls, [["sound", "error"]]);
});

test("master, haptics-only, and both-channel-off settings are respected", () => {
  for (const patch of [{ enabled: false }, { sounds: false }, { haptics: false, sounds: false }]) {
    const { service, calls } = setup();
    service.setPreferences(patch);
    service.play("success");
    assert.equal(
      calls.some(([type]) => type === "sound"),
      false,
    );
    if (patch.enabled === false || patch.haptics === false) assert.deepEqual(calls, []);
  }
});

test("preferences survive a new service and notify subscribed settings", () => {
  const values = new Map();
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
  const first = setup({}, storage);
  let changes = 0;
  const unsubscribe = first.service.subscribe(() => {
    changes += 1;
  });
  first.service.setPreferences({ sounds: false, haptics: false });
  first.service.setPreferences({ enabled: false });
  assert.equal(changes, 2);
  assert.deepEqual(JSON.parse(values.get(feedbackStorageKey)), {
    enabled: false,
    haptics: false,
    sounds: false,
  });
  unsubscribe();
  first.cleanup();
  const second = setup({}, storage);
  assert.deepEqual(second.service.getSnapshot(), first.service.getSnapshot());
});

test("blocked storage does not prevent interaction or changing preferences", () => {
  const storage = {
    getItem() {
      throw Error("blocked");
    },
    setItem() {
      throw Error("blocked");
    },
  };
  const { service, calls } = setup({}, storage);
  service.setPreferences({ haptics: false });
  service.play();
  assert.deepEqual(calls, [["sound", "interaction"]]);
});

test("rapid events coalesce while errors can replace taps immediately", () => {
  const { service, calls, advance } = setup();
  service.play("interaction");
  service.play("selection");
  service.play("submit");
  service.play("error");
  service.play("success");
  advance(100);
  service.play("interaction");
  advance(200);
  service.play("interaction");
  assert.deepEqual(
    calls.filter(([type]) => type === "sound").map(([, kind]) => kind),
    ["interaction", "submit", "error", "interaction"],
  );
});

test("rejected native and vibration calls safely fall back", async () => {
  const { service, calls } = setup({
    native: () => Promise.reject(Error("not available")),
    vibrate() {
      throw Error("permission denied");
    },
  });
  service.play("warning");
  await Promise.resolve();
  assert.deepEqual(calls, [
    ["legacy", "warning"],
    ["sound", "warning"],
  ]);
});

test("disable and page cleanup cancel delayed native fallbacks", async () => {
  for (const cancel of [
    (service) => service.setPreferences({ enabled: false }),
    (service) => service.stop(),
  ]) {
    let resolveNative;
    const { service, calls } = setup({
      native: () =>
        new Promise((resolve) => {
          resolveNative = resolve;
        }),
    });
    service.play("success");
    cancel(service);
    resolveNative(false);
    await Promise.resolve();
    assert.deepEqual(calls, []);
  }
});

test("hidden pages do not play new feedback", () => {
  const { service, calls } = setup({ isActive: () => false });
  service.play("error");
  assert.deepEqual(calls, []);
});

test("existing notifications retain distinct outcome patterns", () => {
  assert.equal(feedbackForNotice("Stock updated"), "success");
  assert.equal(feedbackForNotice("Couldn't save changes. Please try again."), "error");
  assert.equal(feedbackForNotice("Choose a customer"), "warning");
  assert.equal(
    feedbackForNotice("Saved offline — changes will sync when the network returns."),
    "warning",
  );
  assert.equal(feedbackForNotice("Your password has been changed."), "success");
});

function fakeWindow(nav, coarse = false) {
  return {
    navigator: nav,
    document: { visibilityState: "visible", createElement: () => ({}) },
    matchMedia: () => ({ matches: coarse }),
  };
}

test("desktop vibrate API presence alone does not suppress sound fallback", () => {
  let vibrations = 0;
  const backend = createBrowserFeedbackBackend(
    fakeWindow({
      maxTouchPoints: 0,
      vibrate() {
        vibrations += 1;
        return true;
      },
    }),
  );
  assert.equal(backend.vibrate("selection"), false);
  assert.equal(vibrations, 0);
  backend.destroy();
});

test("touch hardware uses the actual vibration return value", () => {
  const patterns = [];
  const backend = createBrowserFeedbackBackend(
    fakeWindow(
      {
        maxTouchPoints: 1,
        vibrate(pattern) {
          patterns.push(pattern);
          return false;
        },
      },
      true,
    ),
  );
  assert.equal(backend.vibrate("success"), false);
  assert.equal(patterns.length, 1);
  assert.equal(patterns[0].length, 3);
  backend.destroy();
});

test("a native Capacitor host uses the installed Haptics plugin", async () => {
  const calls = [];
  const win = fakeWindow({});
  win.Capacitor = {
    isNativePlatform: () => true,
    isPluginAvailable: (name) => name === "Haptics",
    nativePromise: (...args) => {
      calls.push(args);
      return Promise.resolve();
    },
  };
  const backend = createBrowserFeedbackBackend(win);
  assert.equal(await backend.native("error"), true);
  assert.deepEqual(calls, [["Haptics", "notification", { type: "ERROR" }]]);
  backend.destroy();
});

test("installed WebHaptics audio contract plays and cancels without DOM or vibration", async () => {
  assert.equal(version, "0.0.6");
  assert.equal(typeof WebHaptics.prototype.ensureAudio, "function");
  assert.equal(typeof WebHaptics.prototype.playClick, "function");
  const original = Object.getOwnPropertyDescriptor(globalThis, "AudioContext");
  let clicks = 0;
  let closed = 0;
  class FakeAudioContext {
    state = "running";
    sampleRate = 48000;
    destination = {};
    createBiquadFilter() {
      return { frequency: {}, Q: {}, connect() {} };
    }
    createGain() {
      return { gain: {}, connect() {} };
    }
    createBuffer(channels, size) {
      return { getChannelData: () => new Float32Array(size) };
    }
    createBufferSource() {
      return {
        connect() {},
        disconnect() {},
        start() {
          clicks += 1;
          this.onended?.();
        },
      };
    }
    close() {
      closed += 1;
      this.state = "closed";
      return Promise.resolve();
    }
  }
  Object.defineProperty(globalThis, "AudioContext", {
    value: FakeAudioContext,
    configurable: true,
  });
  const audio = new WebHapticsAudio();
  try {
    await audio.play([{ duration: 8 }]);
    assert.equal(clicks, 0, "no audio queues before a user gesture unlocks it");
    await audio.unlock();
    await audio.play([
      { duration: 8, intensity: 0.3 },
      { delay: 50, duration: 8 },
    ]);
    assert.equal(clicks, 1);
    audio.cancel();
    await delay(80);
    assert.equal(clicks, 1);
    await audio.play([{ duration: 8, intensity: 0.3 }]);
    assert.equal(clicks, 2);
  } finally {
    audio.destroy();
    if (original) Object.defineProperty(globalThis, "AudioContext", original);
    else delete globalThis.AudioContext;
  }
  assert.equal(closed, 1);
});
