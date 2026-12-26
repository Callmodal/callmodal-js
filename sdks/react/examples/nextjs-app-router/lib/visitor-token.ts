import { createHmac } from "node:crypto";

export interface Visitor {
  external_id: string;
  name?: string;
  email?: string;
  phone?: string;
}

function encode(value: object): string {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

/**
 * The signed visitor token (HS256 JWT) that proves to CallModal who is signed in. Server only: the identity secret
 * comes from `POST /v1/widget/{widget_id}/rotate_identity_secret`. `undefined` for anonymous visitors.
 */
export function visitorToken(visitor: Visitor | null): string | undefined {
  const secret = process.env.CALLMODAL_WIDGET_IDENTITY_SECRET;
  if (visitor === null || secret === undefined) {
    return undefined;
  }
  const claims = { ...visitor, exp: Math.floor(Date.now() / 1000) + 600 };
  const unsigned = `${encode({ alg: "HS256", typ: "JWT" })}.${encode(claims)}`;
  return `${unsigned}.${createHmac("sha256", secret).update(unsigned).digest("base64url")}`;
}
