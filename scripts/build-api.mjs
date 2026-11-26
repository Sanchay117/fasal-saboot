// Bundle the server code into one plain JS file for Vercel's functions in api/.
// npm packages stay external; Vercel installs them.
import { build } from "esbuild";

await build({
  entryPoints: ["server/handler.ts"],
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node20",
  packages: "external",
  outfile: "api/_server.mjs",
  logLevel: "info",
});
