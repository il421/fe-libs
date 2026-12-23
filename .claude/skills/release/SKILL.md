---
name: release
description: Release a library from this repo (packages/*) - version, changelog, git tag, GitHub release and npm. Works for existing libraries and for the first release of a new one. Use when the user asks to release or publish a library, for example "release forma" or "publish fetch-api-client".
argument-hint: "<library>"
---

# Release a library

`<name>` is the folder in `packages/`, for example `fetch-api-client`. Its npm name is `@fe-libs/<name>`.

If the user did not name a library, list the folders in `packages/` and ask which one. Release one library at a time.

## Rules

- Step 4 commits to `main`, pushes, and creates a tag and a GitHub release. Run it only after the user has seen the dry run and said yes. An earlier yes does not count.
- Never run `npm publish` or `nx release publish`. The user publishes, because npm asks for approval in the browser.
- Never ask for, read or print npm tokens, and never open `~/.npmrc`.
- Never create, move or delete tags by hand.
- If a step fails, stop and show the error. Do not retry step 4: it may have pushed already.

## 1. Update main

```bash
git status --short
```

If this prints anything, stop and tell the user. Do not stash, commit or delete their changes.

```bash
git checkout main
git pull --ff-only --tags origin main
git status -sb
```

If `main` is ahead of `origin/main`, stop and tell the user.

## 2. Check the library

| Check                                 | Command                                                     | If it fails                                                                                             |
| ------------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| The library exists and is not private | `npm pkg get name version private --prefix packages/<name>` | Stop. The name must be `@fe-libs/<name>`, and `private` must not be `true`.                             |
| Nx releases it                        | `grep '"@fe-libs/<name>"' nx.json`                          | Stop. Offer to add it to `release.projects` in `nx.json` through a PR. Continue after the PR is merged. |
| It was released before                | `git tag --list "@fe-libs/<name>@*"`                        | No output means this is the first release. Add `--first-release` to the commands in steps 3 and 4.      |
| GitHub access works                   | `gh auth status`                                            | Stop. Ask the user to run `gh auth login`.                                                              |

## 3. Dry run

```bash
npx nx release --projects=@fe-libs/<name> --skip-publish --dry-run
```

Show the user the current version, the new version and the changelog entry. Then ask if you can release it, and wait.

- **First release:** Nx bumps the version in `package.json`, it does not use it as is. For example, `0.0.1` with a `feat` commit becomes `0.1.0`. Tell the user.
- **"No changes were detected":** there is no `fix`, `feat` or breaking commit for this library since its last tag. Tell the user and stop. If they still want a release, ask them for `patch`, `minor` or `major`, and add `--specifier=<their choice>` in steps 3 and 4.

## 4. Release

Only after a yes. Use the same flags as in the dry run, without `--dry-run`:

```bash
npx nx release --projects=@fe-libs/<name> --skip-publish
```

Check that the tag and the GitHub release exist:

```bash
git ls-remote --tags origin "@fe-libs/<name>@<version>"
gh release view "@fe-libs/<name>@<version>"
```

## 5. Build

```bash
npx nx build @fe-libs/<name>
```

## 6. Publish

Give the user this command to run in their terminal from the repo root, and wait:

```bash
npm publish ./packages/<name> --access public
```

If npm answers 401 or asks them to log in, they run `npm login` first.

When they say it is done, check it:

```bash
npm view @fe-libs/<name>@<version> version
```

It can take a minute to appear. Finish with the released version and the link to the GitHub release.
