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

One form with every kind of field: text, number, date, checkbox, select, nested, a list of texts, a list of objects, and one that depends on another.

- **Controls**, on the left, change how the form is set up: the validator, the result of `onSubmit`, `initialValues`, `notify`, `isEqual`, `disabled`, `readonly`, which fields are on the page, and what the spies subscribe to.
- **Call an action** runs any forma action, with any field name and value.
- **Form state, fields, values and log** show what forma does while you use the form. The spies count their renders.

"Start again" gives you a new form with the same controls. A form that renders without end is stopped, and a crash shows its message.

The URL keeps the controls you changed, so you can reload or share a case. For example, two validators in one form:

```
http://localhost:5173/#tab=forma&validator=both
```

What each part of the form is built on: [ARCHITECTURE.md](../packages/forma/ARCHITECTURE.md).
