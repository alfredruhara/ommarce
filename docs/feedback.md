# Interaction feedback

Ommarce mounts `installFeedback` once in the root route. The service covers login,
all workspace routes, and portalled menus and dialogs through document event
delegation. Existing record components do not need individual feedback hooks.

The feedback icon in the navigation footer and login footer opens personal
controls for every role. Super Admins can also find them under Settings →
General. Feedback starts enabled. The master switch, physical haptics, and
interaction sounds are independent preferences saved as three booleans under
`ommarce.feedback.v1`. No workspace records or account data enter storage.
Preferences also synchronize between tabs.

## Output selection

1. Use a native Capacitor Haptics plugin when a native host exposes it, or the
   browser's native `navigator.playHaptics` capability when available.
2. On touch devices with coarse input, try the Vibration API and check its
   return value. API presence alone is insufficient for desktop Chromium.
3. Where the WebKit switch capability exists, make a best-effort WebHaptics
   request. Always retain sound fallback for this path because JavaScript
   cannot determine whether a synthetic switch activation produced a physical
   tap. This accommodates newer iOS restrictions without version sniffing.
4. When there is no verified physical API path, use WebHaptics' tactile sound
   engine. Physical haptics being switched off also selects sound-only output.

The website does not supply a native iOS bridge itself. In ordinary iOS
browsers, actual hardware feedback remains subject to browser and OS policy.
Vibration/native API acceptance cannot prove that a motor exists or that system
haptics are enabled. Sounds also respect browser autoplay and device mute/volume
settings; audio is unlocked during real pointer or keyboard gestures.

## Sound and dependency maintenance

The creator's [demo](https://haptics.lochie.me/) and
[source](https://github.com/lochie/web-haptics) define the tactile clicks and
patterns used here. Sounds are brief filtered noise impulses, with short repeats
for a buzz or an outcome. They are softened for everyday interaction.

`web-haptics` is pinned to **0.0.6** deliberately. Its public `debug` option
combines audio with hardware and synthetic switch activation; it provides no
public sound-only API. `feedback-web-haptics.ts` therefore contains a narrow,
explicit adapter to the package's internal audio engine. This keeps physical
haptics fully off when requested, without patching global browser APIs or
generating hidden switch clicks from the audio path. The installed-package
contract test must pass before upgrading the dependency. Replace the adapter
with a public sound-only API when the package offers one.

## Extending coverage

Buttons, links, tabs, menu items, selections, sliders, and form submissions are
handled automatically. Native form validation, inline `role="alert"` /
`role="status"` announcements, and the shared `notify` path provide outcomes.
Loading announcements are silent. Click/change pairs, nested controls, and rapid
repeats coalesce; outcomes can replace interaction taps. Pending sound patterns
are cancelled when preferences change, another pattern wins, or the page hides.

Prefer semantic controls for new components. For custom controls:

```tsx
<div role="button" data-feedback="selection">…</div>
<div data-feedback="off">…</div>
<p role="alert" data-feedback-result="warning">Check the quantity.</p>
```

For a known operation result, the shared notification API accepts an explicit
kind. Older calls are classified centrally for compatibility:

```ts
notify("Changes saved", "success");
notify("Could not save changes", "error");
```

If a result needs no visible notice, call `feedback.play("success")` from the
shared operation layer. Avoid adding it to ordinary click handlers. Announcements
already handled by that layer should use `data-feedback-announcement="handled"`
to prevent a second cue from the DOM observer.

## Validation

Run `npm run test:feedback` with Node 22.18+ or Node 24+. It tests output priority,
independent preferences, persistence, denied APIs, cancellation, throttling,
desktop capability detection, the native host adapter, and the installed
WebHaptics audio contract. `npm run build` verifies client and server bundling.

Browser checks cover opening the controls, sound-only previews, the master
switch, persistence after reload, and a 390px phone viewport. Real Android/iPhone
hardware testing is still needed to confirm perceived vibration and sound levels
on specific devices, including iOS 26.5+.
