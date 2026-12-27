# CallModal for JavaScript and TypeScript

> **CallModal isn't open for sign-ups yet**, so API keys and calls aren't available. These are early releases.
> [Join the waitlist](https://callmodal.com/waitlist) and we'll email you when it opens.

The official JavaScript packages of [CallModal](https://callmodal.com), the voice AI platform.

| Package | Directory | Docs |
|---|---|---|
| [`@callmodal/sdk`](sdks/typescript/README.md): the API client | `sdks/typescript` | <https://docs.callmodal.com/sdks/typescript/> |
| [`@callmodal/react`](sdks/react/README.md): React hooks and components | `sdks/react` | <https://docs.callmodal.com/sdks/react/> |

## Quick start

```bash
npm install @callmodal/sdk
export CALLMODAL_API_KEY=cm_live_...
```

```ts
import { CallModalClient } from "@callmodal/sdk";

const client = new CallModalClient(); // reads CALLMODAL_API_KEY

const { call_id } = await client.calls.send({
  phone_number: "+14155550123",
  task: "Confirm tomorrow's 3 pm appointment.",
});
console.info(call_id);
```

This places a real, billed call. Keep the API key on the server. For voice and chat in a React app, start with
[`@callmodal/react`](sdks/react/README.md). More: the two package READMEs above and their docs.

## Working on the packages

```bash
corepack enable
pnpm install
pnpm -r run lint
pnpm -r run typecheck
pnpm -r run test
pnpm -r run build
```

`openapi/openapi.json` is the public API document the SDK types are generated from
(`pnpm --filter @callmodal/sdk run gen:api`) and the tests are checked against.

This repository is generated from CallModal's platform repository, so a pull request here is applied there and
arrives with the next sync. Issues are welcome.

## Licence

MIT, see [LICENSE](LICENSE).
