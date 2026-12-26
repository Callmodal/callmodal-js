# Next.js App Router example

A voice call panel of your own on top of the CallModal widget, with a signed visitor token made on the server.

```sh
(cd ../.. && npm install && npm run build)   # build @callmodal/react
npm install
NEXT_PUBLIC_CALLMODAL_WIDGET_KEY=wgt_... npm run dev
```

The widget needs `voice_enabled`, and `localhost` in its `allowed_domains`. To identify signed-in visitors, fill
in `currentVisitor` in `app/layout.tsx` and set `CALLMODAL_WIDGET_IDENTITY_SECRET` (server only).
