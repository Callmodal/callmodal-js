import { base } from "../../eslint.base.mjs";

export default [
  // The examples are separate applications with their own dependencies.
  { ignores: ["examples/**"] },
  ...base({ tsconfigRootDir: import.meta.dirname, react: true }),
];
