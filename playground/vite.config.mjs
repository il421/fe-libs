import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { defineConfig } from "vite";
import { fakeApi } from "./fake-api.mjs";

const modules = join(import.meta.dirname, "node_modules");
const lockfile = join(modules, ".package-lock.json");

const getLib = name => {
  const installed = existsSync(lockfile)
    ? JSON.parse(readFileSync(lockfile, "utf8")).packages
    : {};

  const lib = installed[`node_modules/@fe-libs/${name}`];
  // Without this check, imports would fall back to the monorepo's linked package
  if (!lib || !existsSync(join(modules, "@fe-libs", name))) {
    throw new Error("Run `npm run local` or `npm run latest` first.");
  }
  return {
    name,
    version: lib.version,
    source: lib.resolved.startsWith("file:") ? "your local build" : "npm"
  };
};

export default defineConfig(() => ({
  plugins: [fakeApi],
  define: {
    __LIBS__: JSON.stringify(["fetch-api-client", "forma"].map(getLib))
  }
}));
