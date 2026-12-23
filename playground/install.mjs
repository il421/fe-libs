// Installs the library the way a user would, from a packed file or from npm.
// Usage: node install.mjs <local|latest>
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";

const mode = process.argv[2];
const here = import.meta.dirname;
const root = join(here, "..");
const packed = join(root, "tmp", "playground");
const name = "fetch-api-client";

const run = (cwd, command, ...args) =>
  execFileSync(command, args, {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"]
  });

const packLocal = () => {
  console.log("Building and packing the local package...");
  run(root, "npx", "nx", "build", `@fe-libs/${name}`);

  rmSync(packed, { recursive: true, force: true });
  mkdirSync(packed, { recursive: true });

  const output = run(
    join(root, "packages", name),
    "npm",
    "pack",
    "--json",
    "--pack-destination",
    packed
  );
  return join(packed, JSON.parse(output)[0].filename);
};

if (mode !== "local" && mode !== "latest") {
  console.error("Usage: node install.mjs <local|latest>");
  process.exit(1);
}

const source = mode === "local" ? packLocal() : `@fe-libs/${name}@latest`;

// Start clean: npm can keep the old copy when the version number is the same
rmSync(join(here, "node_modules"), { recursive: true, force: true });

console.log(`Installing ${source}`);
run(
  here,
  "npm",
  "install",
  "--no-save",
  "--no-package-lock",
  "--no-audit",
  "--no-fund",
  "--prefer-online",
  source
);
