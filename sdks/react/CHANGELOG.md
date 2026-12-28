# Changelog

## 0.1.1 (2026-12-28)

- Corrected the project links, which in 0.1.0 named the wrong repository (`callmodal-react`): they now point to
  `github.com/Callmodal/callmodal-js`. The code is the same as in 0.1.0.

## 0.1.0 (2026-12-26)

First release of `@callmodal/react`, React components and hooks for the CallModal web widget.

- `<CallModalProvider>`: loads the widget script once (Subresource Integrity and CSP nonce supported), starts the
  widget eagerly or on demand, follows the signed visitor token, and removes the widget when it unmounts. An API key
  passed as `widgetKey` is refused before anything is loaded.
- `<CallModalWidget>`: the widget's launcher and panel as a component, with a controlled `open` and event props;
  works with or without a provider above it.
- `useCallModalCall()`: browser voice calls with `start` / `end`, the states `idle`, `connecting`, `active`,
  `ending`, `ended` and `error`, mute, typed errors, and a live transcript whose lines have an `id` and `final`.
- Transcript and mute use the widget's `caption` event and `setMuted`, so calls started with the widget's own button
  can be muted too. For older widget builds only, the hook falls back to reading the widget's caption list and to
  muting the microphone stream it opened itself.
- `useCallModalChat()`: the conversation, including history and unsent messages, and `sendMessage`.
- `useCallModal()`: widget status, panel controls, `identify`, and `load` for lazy loading and retries.
- Server rendering and strict mode safe; React 18.2 and 19; ESM and CommonJS builds with type declarations and a
  `"use client"` directive.
