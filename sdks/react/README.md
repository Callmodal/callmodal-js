# CallModal React SDK

`@callmodal/react` puts a CallModal agent into a React app: browser voice calls and text chat, as ready-made
components or as hooks for an interface of your own. It is a typed wrapper around the
[web widget](https://docs.callmodal.com/guides/widget/), so it runs the same agent, allowed domains, limits and logs
as the embed script. It supports React 18.2 and 19, server rendering and strict mode, and has no runtime
dependencies.

To place phone calls or manage resources, use a server SDK instead; this package never needs an API key.

## Install

```sh
npm install @callmodal/react
# or: pnpm add @callmodal/react · yarn add @callmodal/react · bun add @callmodal/react
```

Then [create a widget](https://docs.callmodal.com/guides/widget/#create-a-widget), add your site (and `localhost`
while you develop) to its `allowed_domains`, and copy its public key. Voice needs `voice_enabled`.

## Keys

`widgetKey` is the widget's **public key** (`wgt_...`). It is meant to be visible in the page and only works on the
widget's allowed domains. Never put an API key (`cm_live_...`, `cm_test_...`) in browser code: the provider refuses
one with `SECRET_KEY_IN_BROWSER`, but by then it is already in your bundle, so rotate it.

## Quickstart

The widget as it is, launcher and panel included:

```tsx
import { CallModalWidget } from "@callmodal/react";

export function Support() {
  return (
    <CallModalWidget widgetKey="wgt_..." onMessage={(message) => console.info(message.text)} />
  );
}
```

A call button of your own:

```tsx
import { CallModalProvider, useCallModalCall } from "@callmodal/react";

function TalkButton() {
  const { state, error, start, end, isMuted, canMute, toggleMute, transcript } = useCallModalCall();
  if (state === "connecting" || state === "active") {
    return (
      <>
        <button onClick={end}>End call</button>
        <button onClick={toggleMute} disabled={!canMute} aria-pressed={isMuted}>
          Mute
        </button>
        <ol>
          {transcript.map((line) => (
            <li key={line.id}>
              {line.role}: {line.text}
            </li>
          ))}
        </ol>
      </>
    );
  }
  return (
    <>
      <button onClick={() => void start()}>Talk to us</button>
      {error && <p role="alert">{error.message}</p>}
    </>
  );
}

export function App() {
  return (
    <CallModalProvider widgetKey="wgt_..." load="lazy">
      <TalkButton />
    </CallModalProvider>
  );
}
```

The widget's launcher is on the page whenever the widget is loaded, and its panel opens when a call starts: it shows
the visitor the privacy notice and the call's status.

Next: the [React SDK guide](https://docs.callmodal.com/sdks/react/), the [examples](#examples) and the reference
below.

## `<CallModalProvider>`

| Prop          | Default                         | Meaning                                                               |
| ------------- | ------------------------------- | --------------------------------------------------------------------- |
| `widgetKey`   | required                        | The widget's public key                                               |
| `userToken`   | —                               | Visitor JWT signed by your server (see below)                         |
| `load`        | `"eager"`                       | `"lazy"` loads the widget when a hook or `<CallModalWidget>` needs it |
| `defaultOpen` | the widget's `open_on_load`     | Open the panel as soon as the widget is ready                         |
| `apiBase`     | `https://api.callmodal.com`     | API origin                                                            |
| `scriptUrl`   | `<apiBase>/widget/v1/widget.js` | Script URL                                                            |
| `integrity`   | —                               | Subresource Integrity hash of the script                              |
| `nonce`       | —                               | Content Security Policy nonce of the script tag                       |
| `onError`     | —                               | Called with every `CallModalError`                                    |

A page has one widget, so render one provider at a time. Unmounting it ends a running call and removes the widget. If
the page already carries the embed script with the same key, the provider uses that widget and leaves it in place.

## `<CallModalWidget>`

Renders no element of its own; the widget draws itself in a shadow root. Inside a provider it uses that widget;
elsewhere it takes `widgetKey` and the provider's other props.

- `open`: show or hide the panel. Leave it out to let the visitor decide.
- `onReady`, `onOpen`, `onClose`, `onMessage`, `onVoiceStart`, `onVoiceEnd`, `onError`.

## `useCallModalCall()`

| Field                                | Meaning                                                                                     |
| ------------------------------------ | ------------------------------------------------------------------------------------------- |
| `state`                              | `idle` → `connecting` → `active` → `ending` → `ended`, or `connecting` → `error`            |
| `start()`, `end()`                   | Start a call from `idle`, `ended` or `error`; end or cancel it                              |
| `callId`                             | The call's id in your call logs and webhooks                                                |
| `endReason`                          | The widget's reason, `cancelled` while connecting, or `null` when the end was not confirmed |
| `error`                              | Why the call did not start, for example `MICROPHONE_DENIED` or `VOICE_UNAVAILABLE`          |
| `transcript`                         | `{id, role, text, final}` lines of both sides; kept until the next call                     |
| `mute()`, `unmute()`, `toggleMute()` | Silence the visitor's microphone                                                            |
| `isMuted`, `canMute`                 | `canMute` is true once the widget is starting the call                                      |

Calls the visitor starts with the widget's own voice button show up here too.

**Transcript.** The lines come from the widget's `caption` event. A line whose `final` is false is replaced in place by
its next text, so use `id` as the key. The server sends finished lines today: each one appears when its speaker is
done. For a complete record, read the call's transcript on your server with the `callId`.

**Mute.** Muting uses the widget's `setMuted`, so it also works for calls started with the widget's own button. Each
call starts unmuted, unless you mute it while it is connecting.

**Older widget builds.** The CallModal API serves the widget script, so you normally get the current one. With a build
from before `caption` and `setMuted`, the hook falls back to reading finished lines from the widget's "Live captions"
list and to muting the microphone stream that `start()` opened (`canMute` is then true once the visitor has allowed
the microphone). A call started with that widget's own button cannot be muted: `canMute` is false and muting sets the
error `MUTE_UNAVAILABLE`.

## `useCallModalChat()`

`messages` is the conversation, oldest first: a returning visitor's recent thread, the greeting, the visitor's
messages (with `state` `pending`, `sent` or `failed`) and complete replies. `role` is `user`, `assistant` or
`human` (a team member who stepped in, with `agent_name`). `sendMessage(text)` resolves to `false` when the message
was refused, with the reason in `error`.

## `useCallModal()`

`status` (`idle`, `loading`, `ready`, `blocked`, `failed`), `error`, `visitorId`, `isOpen`, `open()`, `close()`,
`toggle()`, `identify(data)`, and `load()` to load a lazy widget or try again after `failed`. `blocked` means that
this domain is not in the widget's `allowed_domains`.

## Identify visitors

`identify({ name, email, phone, external_id })` passes unverified details along with the conversation. To let the
agent use a contact's memory, sign a short-lived JWT on your server with the widget's identity secret and pass it as
`userToken` ([claims and signing](https://docs.callmodal.com/guides/widget/#identify-visitors)). A refreshed token
re-identifies the visitor and ends a running voice call, so refresh between calls. Removing it starts an anonymous
session. When a different person signs in, give the provider `key={user.id}` so that the previous person's messages
leave the page.

## Content Security Policy and integrity

Allow the API origin in `script-src` (or pass `nonce`) and in `connect-src`, the widget's `wss://` origin in
`connect-src`, and `blob:` in `script-src` for voice. `GET /v1/widget/{widget_id}/embed_code` returns the current
`integrity` hash. The hash changes with every widget release and a stale one stops the widget from loading, so
fetch it on your server when you render rather than writing it into your code.

## Server rendering

Every export is safe to render on a server and carries `"use client"`, so a Next.js server component can render the
provider directly. The script is requested in the browser only, after the first render.

## Errors

`CallModalError` has a `code` and a `message`. The package adds `INVALID_WIDGET_KEY`, `SECRET_KEY_IN_BROWSER`,
`NO_BROWSER`, `SCRIPT_LOAD_FAILED`, `SCRIPT_LOAD_TIMEOUT`, `DOMAIN_NOT_ALLOWED`, `SESSION_FAILED`,
`VOICE_UNSUPPORTED`, `VOICE_UNAVAILABLE` and `MUTE_UNAVAILABLE` to the codes of the widget and the API. The actions
never throw: read `error` or use `onError`.

## Examples

- [`examples/nextjs-app-router`](https://github.com/Callmodal/callmodal-js/tree/main/sdks/react/examples/nextjs-app-router):
  a call panel, a server-signed visitor token and a CSP nonce.
- [`examples/vite`](https://github.com/Callmodal/callmodal-js/tree/main/sdks/react/examples/vite): a chat interface.
