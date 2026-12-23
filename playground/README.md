# Playground

A small app for trying `fetch-api-client` and `forma` as a user gets them. It installs the real packages, not the linked source.

Run `npm install` in the repo root first. Then, from this folder:

```bash
npm run local   # before a release: builds, packs and installs your local code
npm run latest  # after a release: installs the latest versions from npm
```

Open the URL it prints. Each tab shows the version it runs and where it came from. Run `npm run local` again after you change a library.

## The fetch-api-client tab

Open an operation, change the request if you want, and press Send. You see what was sent, what the server replied and what the library returned.

Each operation says what should happen and where that is written down. After it runs, it gets a mark:

- ✓ **Matches** what is written down.
- ✗ **Differs** from it, so it may be a bug.
- ? **Your decision**: nothing says what should happen.

To add a case, add an entry to `src/fetch/examples.ts`. The server is in `fake-api.mjs`. It keeps its data in memory.

## The forma tab

Each card is one possible issue. It has the text from forma's README, a small working form, and the steps to do. The form shows its live state, so you can compare it with what you see. Nothing is marked right or wrong: you do the steps and decide.

"Start again" resets the form. "Code" shows the code that is running. To add a card, add an entry to `src/forma/issues.tsx`.
