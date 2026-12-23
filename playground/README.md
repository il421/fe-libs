# Playground

A small app for trying `fetch-api-client` as a user gets it. It installs the real package, not the linked source.

Run `npm install` in the repo root first. Then, from this folder:

```bash
npm run local   # before a release: builds, packs and installs your local code
npm run latest  # after a release: installs the latest version from npm
```

Open the URL it prints. The header shows the version it runs and where it came from. Run `npm run local` again after you change the library.

## How to use it

Open an operation, change the request if you want, and press Send. You see what was sent, what the server replied and what the library returned.

Each operation says what should happen and where that is written down. After it runs, it gets a mark:

- ✓ **Matches** what is written down.
- ✗ **Differs** from it, so it may be a bug.
- ? **Your decision**: nothing says what should happen.

To add a case, add an entry to `src/fetch/examples.ts`. The server is in `fake-api.mjs`. It keeps its data in memory.
