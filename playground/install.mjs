// Installs both libraries the way a user would, from a packed file or from npm.
// Usage: node install.mjs <local|latest>
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";

const mode = process.argv[2];
const here = import.meta.dirname;
const root = join(here, "..");
const packed = join(root, "tmp", "playground");
const names = ["fetch-api-client", "forma"];

const run = (cwd, command, ...args) =>
  execFileSync(command, args, {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"]
  });

const packLocal = name => {
  console.log(`Building and packing the local ${name}...`);
  run(root, "npx", "nx", "build", `@fe-libs/${name}`);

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

rmSync(packed, { recursive: true, force: true });
mkdirSync(packed, { recursive: true });

const sources = names.map(name =>
  mode === "local" ? packLocal(name) : `@fe-libs/${name}@latest`
);

// Start clean: npm can keep the old copy when the version number is the same
rmSync(join(here, "node_modules"), { recursive: true, force: true });

console.log(`Installing ${sources.join(" and ")}`);
run(
  here,
  "npm",
  "install",
  "--no-save",
  "--no-package-lock",
  "--no-audit",
  "--no-fund",
  "--prefer-online",
  ...sources
);
