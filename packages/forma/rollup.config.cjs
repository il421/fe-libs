const { withNx } = require("@nx/rollup/with-nx");

const config = withNx(
  {
    main: "./src/index.ts",
    outputPath: "./dist",
    tsConfig: "./tsconfig.lib.json",
    compiler: "swc",
    format: ["esm", "cjs"]
  },
  {
    external: ["react", "react-dom", "react/jsx-runtime"],
  }
);

// Without "type": "module" in package.json, Node only reliably loads ESM from .mjs files.
// withNx names every format "[name].<format>.js", so rename the ESM output here.
for (const output of config.output) {
  if (output.format === "esm") {
    output.entryFileNames = "[name].mjs";
    output.chunkFileNames = "[name].mjs";
  }
}

module.exports = config;
