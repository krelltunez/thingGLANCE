# Contributing to thingGLANCE

Thanks for your interest in contributing! Whether you're fixing a typo, squashing a bug, or building a new feature, you're welcome here. This guide will get you up and running.

---

## Table of Contents

- [Running the app locally](#running-the-app-locally)
- [Running the checks](#running-the-checks)
- [Project structure](#project-structure)
- [Making a pull request](#making-a-pull-request)
- [Reporting security issues](#reporting-security-issues)
- [Reporting bugs](#reporting-bugs)
- [License](#license)

---

## Running the app locally

**Prerequisites:** Node.js 22 and npm.

```bash
git clone https://github.com/krelltunez/thingGLANCE.git
cd thingGLANCE
npm ci
npm ci --prefix stream-deck-plugin
npm run dev
```

The app will be available at `http://localhost:5190`. It hot-reloads on save. The port is deliberately not Vite's default, so the app's browser storage never shares an origin with another GLANCE app's dev server.

The Stream Deck plugin is a package of its own, with its own lockfile. Its tests run with the app's, which is why it is installed too.

The Android, iOS and desktop apps each have their own doc: [docs/android.md](docs/android.md), [docs/ios.md](docs/ios.md) and [docs/desktop.md](docs/desktop.md).

---

## Running the checks

CI runs all of these on every pull request:

| Command | What it does |
|---|---|
| `npm run lint` | ESLint, with zero warnings allowed |
| `npm test` | The unit tests (Vitest), the app's and the Stream Deck plugin's |
| `npx tsc -b` | The type check |
| `npm run build` | The production build, with the service worker |
| `npm run audit` | `npm audit` over both lockfiles, against the advisories already triaged |
| `npm run audit:deprecated` | Deprecated package versions, the same way |

If your change touches sync, the household roster or intents, also run `npm run test:e2e`. It drives two browsers against a real GLANCEvault; the header of [e2e/vault-sync.mjs](e2e/vault-sync.mjs) has the one-liner that starts a local one.

If you're adding non-trivial logic (dates, costs, renewals, reminders, sync), add a test beside it. Most of the logic lives in `src/core`, which has no React, database or DOM in it, so it is easy to test on its own.

---

## Project structure

The README's [Built for what comes next](README.md#built-for-what-comes-next) section maps the folders. In short:

- `src/core/` is the domain logic, pure TypeScript: dates, costs, the horizon and the queue, reminders, links, keyboard shortcuts, and the snapshot every other surface reads.
- `src/db/` is the local database. Every change to data goes through `src/db/queries.ts`.
- `src/views/` and `src/components/` are the screens and their parts.
- `electron/`, `android/`, `ios/` and `stream-deck-plugin/` are the desktop app, the phone and tablet apps, and the Stream Deck plugin.
- `docs/` explains each part in depth. Read the doc for the area you're changing before you start.

If you're looking for a specific feature, searching for its text in `src/locales/en/translation.json` and then for the key in `src/` is faster than browsing.

---

## Making a pull request

1. **Fork the repo** and create a branch from `main`:
   ```bash
   git checkout -b my-fix-or-feature
   ```

2. **Keep changes focused.** One logical change per PR makes review much easier. If you find an unrelated bug while working, open a separate issue or PR for it.

3. **Check your work**: run the checks above. If your change touches sync or intents, run the end-to-end test against a local vault too.

4. **Write a clear PR description.** Explain *what* changed and *why*, not just what the code does. If it fixes a bug, link the issue.

5. **Don't sweat perfection.** If you're unsure about something, open the PR as a draft and ask. We'd rather see a rough PR than no PR.

### Guidelines

The full list of the project's rules is in [CLAUDE.md](CLAUDE.md), under Conventions. The ones you're most likely to meet:

- **It is not a home inventory.** thingGLANCE tracks the things that carry dates. A feature that only catalogues belongs somewhere else.
- **`src/core` stays pure**: no React, database or DOM imports. The widgets, the tray, the MCP server and the background refresh all use it.
- **One write path.** Every change to local data goes through `src/db/queries.ts`, which stamps it and marks it for sync.
- **No text in code.** Every word on screen comes from `src/locales/en/translation.json`, and dates and numbers go through the app's formatters. Read [docs/i18n.md](docs/i18n.md) before adding a string; a test fails on a key that is missing or unused.
- **Colours are the semantic names** (`bg-panel`, `text-dim`, `text-accent`, `ok` / `warn` / `bad`), never raw palette classes, so light and dark stay one set of class names.
- **Every network request goes through `src/sync/shellFetch.ts`.** A test fails on a bare `fetch()`.
- **Sync is GLANCEvault only.** No WebDAV, iCloud or other sync road.
- **A keyboard shortcut starts as a Stream Deck action** ([docs/keyboard.md](docs/keyboard.md)). Don't add one on its own.
- **Avoid adding dependencies** unless necessary. Each one is audited in CI.
- **No em dashes in user-facing copy** (UI strings, docs, READMEs). Commit messages and PR descriptions are fine.

---

## Reporting security issues

Please do **not** file public issues for security vulnerabilities. Email [support@glance-apps.com](mailto:support@glance-apps.com) instead, with "Security" in the subject. This applies to anything that could compromise user data: a leak of the vault token or passphrase, an encryption flaw, XSS, a way for a web page to drive the desktop app's local servers, and so on.

For non-sensitive bugs, use the public issue tracker as described below.

---

## Reporting bugs

Please [open an issue](https://github.com/krelltunez/thingGLANCE/issues) and include:

- **What you expected** to happen
- **What actually happened** (error message, screenshot, or screen recording if relevant)
- **Steps to reproduce**: the more specific, the better
- **Environment:** which app (the web app or PWA and its browser, Android, iPhone or iPad, or the desktop app and its OS), and the version from Settings, About

If you're not sure whether something is a bug or by design, open an issue anyway and we'll figure it out together.

---

## License

By contributing, you agree that your contributions will be licensed under the [MIT License](LICENSE).
