// The version is read from package.json at build time (tsup/esbuild inline only this one field), so a
// `changeset version` bump is the single edit a release needs: the `X-CM-Client` header and `VERSION` follow it.
import { version } from "../package.json";

/** SDK version: the `version` field of this package's `package.json`. */
export const VERSION: string = version;
