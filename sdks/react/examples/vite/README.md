# Vite example

A chat interface of your own next to the widget's panel.

```sh
(cd ../.. && npm install && npm run build)   # build @callmodal/react
npm install
VITE_CALLMODAL_WIDGET_KEY=wgt_... npm run dev
```

Add `localhost` to the widget's `allowed_domains`. `VITE_CALLMODAL_API_BASE` points it at another API, for example
`http://localhost:8000`.
