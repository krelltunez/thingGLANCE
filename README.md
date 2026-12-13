# thingGLANCE

**Know what's next for your things.** A privacy-first tracker for the dates attached to the things you own: when a warranty ends, when a trial starts charging, when a plan renews, when security updates stop, and when it is time to replace it. Runs in your browser, with no account and no server unless you bring your own.

**[Try it in your browser](https://thingglance.app): no account, nothing to install.** Add your first thing and its dates are on the radar in a minute or two.

Part of the **GLANCE family**: focused, standalone apps connected through a shared intent protocol. See also [dayGLANCE](https://github.com/krelltunez/dayGLANCE) (today), [lastGLANCE](https://github.com/krelltunez/lastGLANCE) (recent upkeep), thingGLANCE (what's next for your things), and [lifeGLANCE](https://github.com/krelltunez/lifeGLANCE) (your whole timeline).

[<img src="docs/badges/google-play.png" alt="Get it on Google Play" height="60">](https://play.google.com/store/apps/details?id=com.thingglance.app) [<img src="docs/badges/app-store.svg" alt="Download on the App Store" height="60">](https://apps.apple.com/us/app/thingglance-warranty-subs/id6836193407)

[![Version](https://img.shields.io/github/package-json/v/krelltunez/thingGLANCE?color=green&label=version)](../../releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

---

![thingGLANCE's Glance page: the dates that need a decision, the next 12 months, and the fleet by how much life is left](docs/screenshots/hero.png)

thingGLANCE is a progressive web app that answers one question: *what's next for my things, and does any of it need a decision now?* It is **not** a home inventory: no serial-number spreadsheets, no receipts to scan. It tracks the handful of things that carry dates, and what they cost.

It has four pages:
- **Glance**: what needs a decision, the next 12 months, the fleet by how much life is left, plan charges month by month, and an upgrade fund.
- **Horizon**: every thing as a lane on one time axis (coverage, the support window, renewals, your planned replacement), or the same dates as an agenda.
- **Things**: each thing with a life-left ring, a verdict, its coverage and its next date.
- **Plans**: every subscription, what it costs a month and a year, and what will leave your account over the next 12 months.

---

## iPhone & iPad App

thingGLANCE is available on the **App Store** for iPhone and iPad. It is the full thingGLANCE experience with native integrations, a one-time purchase with nothing to unlock inside it, and one purchase covers your iPhone, iPad and Mac.

[<img src="docs/badges/app-store.svg" alt="Download on the App Store" height="50">](https://apps.apple.com/us/app/thingglance-warranty-subs/id6836193407)

The iOS app adds what only makes sense on an iPhone or iPad:

| Feature | Details |
|---|---|
| 🏠 **Home Screen widgets** | Needs a decision, Next up, a single thing with its life-left ring, plan charges for the next 30 days, and Add a thing. Clear a date with one tap |
| 🔒 **Lock Screen and Control Center** | Lock Screen widgets for how many dates are waiting and the next one counted down, and an Add a thing control in Control Center (iOS 18) |
| 🗣️ **Siri, Spotlight and Shortcuts** | Ask what's next, settle a date, add a thing, or open what needs a decision. Asking and settling run without opening the app (iOS 17) |
| 🔔 **Actionable reminders** | A heads-up when a date enters its window and one last call closer in. "Done with this" or "Send to dayGLANCE" right from the notification |
| 📤 **Share sheet and quick actions** | Share a product page from Safari or any other app to start a new thing, and long-press the app icon for shortcuts |
| 🔑 **Keychain** | Your vault credentials and encryption key live in the device Keychain, not in web storage |

---

## Android App

A native Android app is available on Google Play and as a direct APK download. The Google Play build is a commercial binary that supports continued development.

[<img src="docs/badges/google-play.png" alt="Get it on Google Play" height="50">](https://play.google.com/store/apps/details?id=com.thingglance.app)

[**Download APK from Releases →**](../../releases)

[**Get it on Obtainium →**](https://github.com/ImranR98/Obtainium)
<br> *Just point Obtainium to `krelltunez/thingGLANCE`!*

### Play or sideload?

The two builds are the same app with every feature on: there is no paywall in either. The Play build is the paid copy, and its **Settings → About** says *Bought on Google Play*. The sideload APK is free and says nothing of the kind.

They are signed with different keys, so Android cannot update one into the other. Switching needs an uninstall, and **uninstalling erases local data**: export a backup first (**Settings → Data**), or connect [GLANCEvault](#sync--storage) before you switch.

### Verifying the APK

Every release publishes `SHA256SUMS.txt` next to the APK:

```bash
sha256sum -c --ignore-missing SHA256SUMS.txt   # run in the folder you downloaded into
```

The APK is signed with this certificate. Any APK claiming to be thingGLANCE with a different fingerprint was not built by us:

```
SHA-256: A9:74:4A:20:DA:E3:6A:12:8D:E2:A2:BA:76:45:98:26:F5:53:C8:7A:22:9C:81:86:26:88:51:CD:C1:10:90:C1
```

```bash
apksigner verify --print-certs thingglance.apk
```

(The Play copy is re-signed by Google Play App Signing, so it legitimately shows a *different* fingerprint. That is itself a way to tell the two apart.)

The Android app ships the full web app in a WebView with native enhancements that aren't possible in a browser:

| Feature | Details |
|---|---|
| 🏠 **Home screen widgets** | Needs a decision (scrolls, with clear and send-to-dayGLANCE buttons), Next up, a single thing with its life-left ring, plan charges for the next 30 days, and Add a thing |
| ⚡ **Quick Settings tiles** | A "Needs a decision" tile with a live count of what's waiting, and an "Add a thing" tile |
| 🔔 **Background reminders** | A heads-up when a date enters its window and one last call closer in, even when the app is closed, with "Done with this" and "Send to dayGLANCE" on the notification |
| 🔄 **Background refresh** | A few times a day the app syncs with your vault without opening, so widgets and reminders stay current with what changed on other devices |
| 📤 **Share and app shortcuts** | Share a product page from any app to start a new thing, and long-press the icon for Add a thing, Add a plan or Needs a decision |
| 🔗 **Native intents** | Hand dates to dayGLANCE through the GLANCE intents protocol, drive thingGLANCE from Tasker and other automation apps, and see it on GLANCElauncher's planning page |
| 🔑 **Android Keystore** | Your vault credentials and encryption key are encrypted with a key held by the Android Keystore |

| Glance | Needs a decision |
|:-:|:-:|
| ![thingGLANCE's Glance page on Android](store-assets/play/phone/1-glance.png) | ![The dates that need a decision, on Android](store-assets/play/phone/2-decide.png) |

| Horizon | Widgets |
|:-:|:-:|
| ![The Horizon on Android](store-assets/play/phone/3-horizon.png) | ![thingGLANCE's home screen widgets on Android](store-assets/play/phone/7-widgets.png) |

---

## Desktop App (macOS, Windows, Linux)

thingGLANCE runs as a desktop app on macOS, Windows and Linux. The direct downloads are free, with every feature on. On a Mac it is also on the **Mac App Store**, where the one purchase that covers your iPhone and iPad covers your Mac too.

[**Download for macOS, Windows or Linux from Releases →**](../../releases)

[<img src="docs/badges/app-store.svg" alt="Download on the Mac App Store" height="50">](https://apps.apple.com/us/app/thingglance-warranty-subs/id6836193407)

| Platform | Download | Notes |
|---|---|---|
| macOS | `.dmg` (or `.zip`), Apple silicon and Intel | |
| Windows | `Setup .exe` | Not code-signed yet, so SmartScreen may warn at first launch: **More info → Run anyway** |
| Linux | `AppImage` or `.deb`, x64 and arm64 | `thingglance://` links work once the app is installed from the `.deb`, or the AppImage is integrated (appimaged, Gear Lever) |

The desktop app adds what makes sense on a computer:

| Feature | Details |
|---|---|
| 📌 **Menu bar and tray** | What needs a decision, what's coming up and plan charges for the next 30 days, one click away, with **Done with this** right there and a search over your things (macOS menu bar, Windows tray; a menu on Linux) |
| 🔔 **Reminders** | Dates as system notifications, even with the window closed; on macOS, **Done with this** and **Send to dayGLANCE** from the notification |
| 🌙 **Runs in the background** | Closing the window keeps reminders coming; optional **Open at login** |
| ⌨️ **Global shortcuts** | Record one to open the tray popup or show the window from anywhere |
| 🔗 **`thingglance://` links** | Open a thing, a plan or a page from anywhere |
| 🏠 **Vaults on your network** | The app makes its own requests, so a self-hosted vault needs no allowed origin for it; one on your own network is reached once you allow its address |
| 🔑 **Secure storage** | Your vault credentials in the macOS Keychain, the Windows credential store or the Linux keyring |
| 🤖 **AI assistants (MCP)** | Let Claude or another MCP assistant read your things and plans, and with your say-so add and change them; off by default ([below](#ai-assistants-and-stream-deck-desktop)) |
| 🎛️ **Stream Deck** | Keys and dials for what needs a decision, how many are waiting, what's coming up, plan charges, a single thing and Add a thing, with the plugin from Releases |

The direct downloads update themselves: a newer release is downloaded in the background and installed when the app restarts (a `.deb` asks for your password through `apt` when you choose to restart). **Settings → About** has the switch and a manual check. The Mac App Store version is updated by the App Store. Releasing is described in [docs/desktop.md](docs/desktop.md#releasing).

---

## Features

### Things

- **Life left**: each thing gets a ring and a bar for how much of its window is left, with marks where coverage and support end
- **Verdicts you can read in one look**: Prime, Solid, Watch, Replace soon, or Past its window
- **Web lookup**: type a product name and the form fills in a photo, specs and release date from Wikipedia, and the end of security updates from [endoflife.date](https://endoflife.date). Where a maker has not published an end date, the app estimates one from their usual support window and says it is an estimate
- **Coverage**: the manufacturer's warranty, extended cover and anything else that ends, each on the thing's timeline
- **Planned replacement**: say when you mean to replace it, and the date is tracked like any other
- **Cost of ownership**: per day so far, and per day if you keep it as long as planned. Retired things keep their final number, less what you sold them for
- **Upgrade fund**: what to set aside each month so every replacement is paid for the day it is due

### Plans

- **Subscriptions, memberships and service plans**: weekly, monthly, quarterly or yearly, normalised to what they cost a month and a year
- **Charges month by month**: what will actually leave your account over the next 12 months
- **Trials**: flagged before they convert
- **Review before it renews**: mark a plan for review and you are reminded ahead of each renewal, with what you would get back by cancelling
- **Fixed terms**: a lease or installments end on their last payment, not renew forever

### Everywhere

- **Needs a decision**: each date lands in the queue inside its own lead window (a warranty 45 days out, end of support six months out, an annual renewal a month out, a trial ten days out). Clear it when you have decided, or send it to dayGLANCE as a task
- **T-minus countdowns**: `T-12d` before a date, `T+19d` after it
- **Household**: say who each thing belongs to, who pays for each plan and who deals with each date. Reminders go to the person who deals with it, and a private item is seen only by its owner, on any device
- **Keyboard shortcuts** at any screen size, a phone with a keyboard included: `J` / `K` to step through the dates, `X` to mark one done, `N` to add a thing, `/` or `⌘K` to search, `1` to `4` for the pages, `?` for the list ([docs/keyboard.md](docs/keyboard.md))
- **Sample data** to try it with, always relative to today. Samples never sync, and editing one makes it yours
- **Cloud sync** through GLANCEvault, a sync server you host, always end-to-end encrypted
- **PWA**: installable, works offline, auto-updates
- **Light, dark and system themes**, and one currency of your choice for every amount
- **Languages**: English for now. Every word is in one catalog, so a language is one file to add ([docs/i18n.md](docs/i18n.md))

---

## Tech Stack

| Layer | Technology |
|---|---|
| UI | React 19, Tailwind CSS, Lucide icons |
| Local storage | Dexie (IndexedDB) |
| Sync | `@glance-apps/sync` (GLANCEvault engine) |
| Intents | `@glance-apps/intents` |
| Build | Vite 8, TypeScript |
| PWA | vite-plugin-pwa (Workbox) |
| Mobile | Capacitor 8 (Android + iOS) |
| Desktop | Electron |
| Container | nginx (production), Docker |

---

## Quick Start

Use the hosted version at [thingglance.app](https://thingglance.app), or self-host with Docker. thingGLANCE is configured entirely in the app: there are no environment variables to set.

### Self-host with Docker

```bash
docker run -d \
  -p 3000:80 \
  --restart unless-stopped \
  ghcr.io/krelltunez/thingglance:latest
```

Or with Docker Compose:

```yaml
services:
  app:
    image: ghcr.io/krelltunez/thingglance:latest
    ports:
      - "3000:80"
    restart: unless-stopped
```

Available at `http://localhost:3000`. The image is nginx and static files: no Node process, no database. The container answers `GET /healthz` for health checks.

Behind your own domain:

- **Use HTTPS.** The service worker, the install prompt and encryption all need a secure context. Terminate TLS at your reverse proxy.
- **Allow it on your vault.** Add the app's address (for example `https://things.example.com`) to the vault's `GLANCEVAULT_ALLOWED_ORIGINS`. See [Allowing thingGLANCE on your vault](#allowing-thingglance-on-your-vault).
- **Don't buffer the vault's event stream.** Live updates arrive over `GET /events` on the vault. If the proxy in front of the *vault* buffers responses, the stream stays silent and sync falls back to checking every few minutes. For nginx that means `proxy_buffering off;` on that location.

### Self-host (static files)

```bash
npm ci
npm run build
# Serve the dist/ folder from any static host (nginx, Caddy, Cloudflare Pages, etc.)
```

### Build from Source

```bash
npm ci
npm ci --prefix stream-deck-plugin   # the Stream Deck plugin is a package of its own
npm run dev        # Vite dev server at http://localhost:5190
npm run build      # Production build -> dist/
npm run lint       # ESLint
npm test           # Unit tests
```

[CONTRIBUTING.md](CONTRIBUTING.md) has every check CI runs.

### Mobile apps (Android & iOS)

Native Android and iOS apps are built from the same web build with [Capacitor](https://capacitorjs.com/):

```bash
./build-android.sh     # a debug APK (needs JDK 21 and the Android SDK)
npm run build:ios      # build and sync into ios/, then open it in Xcode (requires macOS)
```

The details are in [docs/android.md](docs/android.md) and [docs/ios.md](docs/ios.md).

### Desktop app (Electron)

The desktop app is the same web build in an [Electron](https://www.electronjs.org/) shell. Its design is [docs/desktop.md](docs/desktop.md).

```bash
npm run dev:electron            # the app with hot reload
npm run build:electron          # installers for this OS -> dist-app/
npm run build:electron:dir      # the unpacked app only
npm run test:electron-smoke     # the packaged app's smoke test
npm run build --prefix stream-deck-plugin   # the Stream Deck plugin
```

---

## Sync & Storage

All data is stored locally in IndexedDB (via Dexie). Sync is optional and configured in **Settings → GLANCEvault**.

thingGLANCE syncs through one road: [GLANCEvault](https://github.com/glance-apps/glance-vault), a sync server you host (or GLANCEvault Pro), always end-to-end encrypted with the same passphrase as your other GLANCE apps. Connect with a GLANCEvault Pro account key, or with a self-hosted URL, account id and device token.

- **Live updates**: while the app is open it syncs the moment another device writes, with polling underneath as the backstop
- **Household**: the member list is the shared GLANCE roster, the same one the other GLANCE apps use, so the people you set up in one appear in all of them ([docs/household-members.md](docs/household-members.md))
- **Encryption**: AES-256-GCM, with a key made from your passphrase. The passphrase never leaves the device, and there is no recovery mechanism, so store it somewhere safe
- **Sample data never syncs**

### Allowing thingGLANCE on your vault

Set this in the vault's `.env`. The list replaces the server's default rather than adding to it, so name every app you use; `glance-users` is the shared household roster.

```
GLANCEVAULT_ALLOWED_APPS=dayglance,dayglance-bridge,glance-users,lastglance,lastglance-people,lifeglance,thingglance
```

Then recreate the container. A stop and start, or a restart, keeps the environment the container was created with and never re-reads `.env`:

```bash
docker compose up -d --force-recreate
```

`GET /healthz` on the vault shows the list in effect. If `thingglance` is still missing:

- `docker compose config | grep ALLOWED` shows what Compose resolved. No `GLANCEVAULT_ALLOWED_APPS` line means the compose file does not pass it through: add `GLANCEVAULT_ALLOWED_APPS: ${GLANCEVAULT_ALLOWED_APPS:-}` under the service's `environment:`. An empty value means `.env` is not beside the compose file, or the line is misspelled or still commented out.
- A vault run from Portainer, Unraid or another stack UI takes its variables from that tool's settings, not from `.env`.

**If household members do not sync**, check that `glance-users` is in the list. A vault that leaves it out still syncs things, but refuses the shared roster for every GLANCE app, and each app quietly keeps only its own copy. thingGLANCE says so under Settings → Household; dayGLANCE and lastGLANCE need a restart after the list is fixed, since they stop trying for the rest of the session.

The allowed origins travel the same road, so the same checks apply to `GLANCEVAULT_ALLOWED_ORIGINS`. Only the web app and the PWA need an origin allowed (`https://thingglance.app` for the hosted one): the Android and desktop apps make their own requests.

---

## Integrations

Integrations travel over the GLANCE intents protocol, through your own GLANCEvault, always encrypted. Configure them in **Settings → Integrations**.

### dayGLANCE

thingGLANCE can send a date to [dayGLANCE](https://github.com/krelltunez/dayGLANCE) as a task: from the queue, a widget or a reminder. Completing the task in dayGLANCE clears the date here, on every device.

### AI assistants and Stream Deck (desktop)

In the desktop app, **Settings → Integrations → On this computer**. Both are off by default and listen on this computer only (127.0.0.1), never on the network.

- **AI assistants (MCP).** Lets Claude or another MCP assistant read your things, plans and dates: "what should I cancel?", "what is out of support?". **Allow changes** is a second switch that lets it add things, plans and coverage, edit them, and settle a date ("I just bought a Pixel 9, add it"). It can never delete anything, makes at most 30 changes a minute, and every change it made this session can be undone from Settings or the tray menu. In the direct downloads for macOS and Windows, **Set up Claude Desktop** adds thingGLANCE to Claude Desktop in one click (the Mac App Store version links to the setup guide instead); for Claude Code, Settings gives the command to copy. The tools are listed in [docs/mcp.md](docs/mcp.md).
- **Stream Deck.** Turn it on, then install `com.thingglance.streamdeck.streamDeckPlugin` from [Releases](../../releases) (Stream Deck 7.1 or later). Six actions: **Queue** (the dates waiting on a decision, one at a time; tap for the next, hold to mark it done), **Waiting** (how many), **Coming up**, **Charges** (the next 30 days), a chosen **Thing** and **Add a thing**. On a Stream Deck + dial, turn Queue or Coming up to move through them and push to act. See [docs/stream-deck.md](docs/stream-deck.md).

### Automation

**Android.** Tasker and other automation apps can add things, plans and coverage, clear a date or send it to dayGLANCE, read the current state, and open the app, through `app.thingglance.*` intents. Off until you turn it on in Settings. See [docs/tasker.md](docs/tasker.md).

**GLANCElauncher.** With thingGLANCE installed, the GLANCE family's home screen gets a planning page for your things, with "Done with this" and "Send to dayGLANCE" on each date. See [docs/launcher.md](docs/launcher.md).

**iPhone and iPad.** The same verbs are App Shortcuts, so they work in Siri, Spotlight and the Shortcuts app with nothing to set up: ask what's next, settle a date, add a thing, or open what needs a decision. Requires iOS 17.

---

## Data & Backups

- **Export**: download a full JSON backup at any time from **Settings → Data**. It holds everything except sample data
- **Import**: restore from a backup file. Importing merges item by item, newest wins, so it never rolls anything back
- **Sample data**: explore with a realistic set of things and plans, and remove it from **Settings → Data** when you are ready

---

## Privacy

thingGLANCE has no backend, no analytics, and no accounts. All data is stored locally on your device. Sync goes only to a GLANCEvault you choose, where it is end-to-end encrypted so the server never sees plaintext. The web lookup sends only the product name you type, and only when you use it, to Wikipedia and endoflife.date. On the desktop, an AI assistant you connect (off by default) sends what it reads to the company that runs it, under that company's terms. See the [privacy policy](https://www.glance-apps.com/thingglance/privacy).

---

## Contributing

Contributions are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for how to run the app locally, project structure, pull request guidelines, and how to report bugs or security issues.

---

## License

The source code is [MIT-licensed](LICENSE): free to build, self-host, modify, and distribute. The web app is free to use, [hosted](https://thingglance.app) or [self-hosted](#quick-start), and free builds are on the [releases page](../../releases): the desktop apps, a sideload APK for Android (with `SHA256SUMS.txt` to check it against), and the Stream Deck plugin.

The paid Google Play / App Store builds are a convenience distribution that funds development: you're paying for the packaged, signed, auto-updating binary, not the code.

The thingGLANCE name, logo, and app icon are trademarks and are not covered by the MIT license.

---

## Support

If thingGLANCE has been useful to you, consider supporting its development:

[![GitHub Sponsors](https://img.shields.io/badge/GitHub_Sponsors-EA4AAA?logo=githubsponsors&logoColor=white)](https://github.com/sponsors/krelltunez)
[![Ko-fi](https://img.shields.io/badge/Ko--fi-F16061?logo=kofi&logoColor=white)](https://ko-fi.com/krelltunez)
