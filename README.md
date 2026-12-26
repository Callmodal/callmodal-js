# CallModal for JavaScript and TypeScript

The official JavaScript packages of [CallModal](https://callmodal.com), the voice AI platform.

| Package | Directory | Docs |
|---|---|---|
| [`@callmodal/sdk`](sdks/typescript/README.md): the API client | `sdks/typescript` | <https://docs.callmodal.com/sdks/typescript/> |
| [`@callmodal/react`](sdks/react/README.md): React hooks and components | `sdks/react` | <https://docs.callmodal.com/sdks/react/> |

```bash
npm install @callmodal/sdk
```

## Working on the packages

```bash
corepack enable
pnpm install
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
