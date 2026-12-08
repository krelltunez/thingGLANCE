// electron-builder config for the thingGLANCE desktop app (docs/desktop.md).
// After lastGLANCE's electron-builder.config.cjs, itself after dayGLANCE's
// (krelltunez/dayGLANCE@8d72008), whose comments explain the lessons kept here.
//
// Signing is driven by the environment:
//
//   Developer ID (release-desktop.yml, or locally with these set):
//     CSC_LINK, CSC_KEY_PASSWORD      the Developer ID Application .p12
//     APPLE_ID, APPLE_APP_SPECIFIC_PASSWORD, APPLE_TEAM_ID  for notarization
//   With no CSC_LINK, macOS builds are ad-hoc signed by the afterPack hook (an
//   "unidentified developer" prompt instead of a hard "damaged" block).
//
//   Mac App Store (npm run build:electron:mas, built locally and uploaded with
//   Transporter; docs/desktop.md, "Releasing"): the "Apple Distribution" (or
//   "3rd Party Mac Developer Application") and "Mac Installer Distribution"
//   certificates in the login keychain, and the provisioning profile at
//   electron/thingglance.mas.provisionprofile (git-ignored) or wherever
//   MAC_PROVISIONING_PROFILE points.

const { readdirSync } = require('node:fs');
const path = require('node:path');

// The shipped languages, read from where the app keeps its catalogs, so a new
// one reaches the macOS bundle metadata with nothing else to remember.
const SHIPPED_LANGUAGES = readdirSync(path.join(__dirname, 'src', 'locales'), { withFileTypes: true })
  .filter((e) => e.isDirectory())
  .map((e) => e.name)
  .sort();

// Apple's spelling where it differs from ours (CFBundleLocalizations only).
const APPLE_LANGUAGE_IDS = { 'zh-CN': 'zh-Hans' };

const hasCert = Boolean(process.env.CSC_LINK);
// The MAS script is the only thing that sets THINGGLANCE_MAS_BUILD. Such a
// build signs from the keychain (no CSC_LINK) and must never inherit the
// ad-hoc `identity: null` below, which would skip signing.
const isMasBuild = process.env.THINGGLANCE_MAS_BUILD === '1';

// The MCP bridge (docs/mcp.md, "Connecting an assistant") rides along into
// Resources/mcp-bridge on direct macOS and Windows builds, where "Set up
// Claude Desktop" points Claude at it (mcpDesktopConfig.ts, bridgeScriptPath).
// Never on the Mac App Store build (the app must not install or run code
// there), never on Linux (no Claude Desktop; an AppImage's path changes every
// launch). extraResources is per platform, so each declares it: a platform
// that forgets ships a button pointing at nothing (dayGLANCE's Windows build
// once did; the handler now refuses with bridge_missing).
const MCP_BRIDGE_RESOURCE = { from: 'node_modules/@glance-apps/mcp-bridge', to: 'mcp-bridge' };

// CFBundleVersion for App Store uploads, which must strictly increase:
// YYYYMMDD.HHMM from the build time (BUILD_NUMBER overrides). The marketing
// version stays package.json's. Set on MAS builds only.
function masBuildVersion() {
  if (process.env.BUILD_NUMBER) return process.env.BUILD_NUMBER;
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}.${p(d.getHours())}${p(d.getMinutes())}`;
}

// Packages main imports at run time, with everything they import in turn: the
// MCP host kit and the SDK it serves (docs/mcp.md), and the Stream Deck
// listener's WebSocket server (docs/stream-deck.md). builderConfig.test.ts
// computes the closure from main's imports and holds this list to it.
const MAIN_RUNTIME_PACKAGES = [
  '@glance-apps/mcp-host',
  '@modelcontextprotocol/server',
  '@modelcontextprotocol/node',
  '@modelcontextprotocol/core',
  '@hono/node-server',
  'hono',
  'zod',
  // The Stream Deck listener (streamDeckServer.ts). Its two optional native
  // peers (bufferutil, utf-8-validate) are not installed and not needed.
  'ws',
];

// The in-app updater (docs/desktop-auto-update.md): electron-updater, which
// appUpdater.ts loads dynamically, with everything it imports in turn, each
// found the way Node finds it. Direct builds only: the Mac App Store delivers
// its own updates and allows no other mechanism, so that build carries
// neither the library nor the modules that use it (and no feed, below).
// builderConfig.test.ts holds these two lists to the library's closure.
const UPDATER_RUNTIME_PACKAGES = [
  'electron-updater',
  'graceful-fs',
  'jsonfile',
  'universalify',
  'js-yaml',
  'argparse',
  'lazy-val',
  'lodash.escaperegexp',
  'lodash.isequal',
  'tiny-typed-emitter',
  'debug',
  'ms',
];
// The versions npm nested inside electron-updater because the top-level
// copies are other versions (semver 6, fs-extra 9, sax 1.1, builder-util-runtime
// 9.7.1, all brought by the build tools). A `node_modules/x/**/*` pattern does
// not reach a node_modules folder inside x, so each is copied by a file set of
// its own; without them the library loaded against the top-level versions
// (lastGLANCE's, without sax, did not load at all). Their own dependencies
// resolve upward to the top-level copies above.
const UPDATER_NESTED_PACKAGES = [
  'electron-updater/node_modules/builder-util-runtime',
  'electron-updater/node_modules/fs-extra',
  'electron-updater/node_modules/sax',
  'electron-updater/node_modules/semver',
];

/** @type {import('electron-builder').Configuration} */
module.exports = {
  // One id everywhere: Android, iOS and every desktop build, the Mac App Store
  // one included (docs/ROADMAP.md, "Identifiers"). Matching iOS and Mac ids is
  // what lets one purchase cover both.
  appId: 'com.thingglance.app',
  ...(isMasBuild ? { buildVersion: masBuildVersion() } : {}),
  productName: 'thingGLANCE',
  copyright: 'Copyright © 2026 GLANCE Apps',
  afterPack: './scripts/codesign-ad-hoc.cjs',
  // Notarizes a Developer ID build; a no-op without CSC_LINK and for MAS.
  afterSign: './scripts/notarize.cjs',
  // No native runtime dependency ships (see files), so there is nothing for
  // @electron/rebuild to compile.
  npmRebuild: false,
  directories: {
    buildResources: 'electron/resources',
    output: 'dist-app',
  },
  // The renderer is one Vite bundle, so its dependencies are already inside
  // dist/ and node_modules is left out. Main is compiled by tsc, not bundled,
  // so what main imports would ship beside it (MAIN_RUNTIME_PACKAGES).
  // Sourcemaps stay out of the package.
  // thingglance:// (docs/desktop.md, "Links"): CFBundleURLTypes on macOS, the
  // registry on Windows (NSIS), and the .desktop MimeType on Linux, which the
  // deb registers on install and an AppImage only once integrated.
  protocols: [{ name: 'thingGLANCE', schemes: ['thingglance'] }],
  files: [
    'dist/**/*',
    'dist-electron/**/*',
    '!**/*.map',
    '!node_modules/**/*',
    ...MAIN_RUNTIME_PACKAGES.map((name) => `node_modules/${name}/**/*`),
    ...(isMasBuild ? [] : UPDATER_RUNTIME_PACKAGES.filter((name) => !MAIN_RUNTIME_PACKAGES.includes(name)).map((name) => `node_modules/${name}/**/*`)),
    ...(isMasBuild ? [] : UPDATER_NESTED_PACKAGES.map((rel) => ({ from: `node_modules/${rel}`, to: `node_modules/${rel}`, filter: ['**/*'] }))),
    // The Claude Desktop setup and the in-app updater are left out of the Mac
    // App Store build (the app must not install or run code there, and the
    // store delivers its updates). Top-level negations: a per-target files
    // array is a separate matcher whose negations do not compose (dayGLANCE's
    // finding). The updater's library is not listed for that build at all;
    // its negation stays as a second lock.
    ...(isMasBuild ? [
      '!dist-electron/mcpDesktopSetup*', '!dist-electron/mcpDesktopConfig*',
      '!dist-electron/appUpdater*', '!**/node_modules/electron-updater/**',
    ] : []),
  ],
  // The feed the in-app updater reads (docs/desktop-auto-update.md): this
  // repository's GitHub releases, written into the packaged app as
  // resources/app-update.yml. None for the Mac App Store build. The release
  // workflow passes --publish never: CI attaches the files, electron-builder
  // never uploads.
  publish: isMasBuild ? null : { provider: 'github', owner: 'krelltunez', repo: 'thingglance' },
  // The tray icons, outside the asar so nativeImage reads them from
  // process.resourcesPath/tray.
  extraResources: [{ from: 'electron/resources/tray', to: 'tray' }],
  mac: {
    // mas options merge over these and arrays concatenate, so a mas section
    // could not take the bridge back out: it is left out here instead.
    extraResources: isMasBuild ? [] : [MCP_BRIDGE_RESOURCE],
    // null: ad-hoc (no certificate); undefined: electron-builder picks the
    // Developer ID identity when CSC_LINK is set.
    identity: hasCert || isMasBuild ? undefined : null,
    hardenedRuntime: hasCert,
    // Notarization is the afterSign hook's job (scripts/notarize.cjs).
    notarize: false,
    entitlements: 'electron/entitlements.mac.plist',
    entitlementsInherit: 'electron/entitlements.mac.plist',
    category: 'public.app-category.productivity',
    icon: 'electron/resources/icon-mac.png',
    // Only the shipped languages' .lproj folders survive; Apple reads the
    // folders as the app's languages (dayGLANCE's listing once claimed 50+).
    electronLanguages: SHIPPED_LANGUAGES,
    extendInfo: {
      CFBundleLocalizations: SHIPPED_LANGUAGES.map((l) => APPLE_LANGUAGE_IDS[l] || l),
      // Export compliance, as the iOS app's Info.plist declares it (docs/ios.md):
      // only standard algorithms, for end-to-end sync. Without the key App
      // Store Connect holds every Mac upload until the question is answered by
      // hand. The mas build takes it from here like everything else.
      ITSAppUsesNonExemptEncryption: false,
    },
    target: [
      { target: 'dmg', arch: ['x64', 'arm64'] },
      { target: 'zip', arch: ['x64', 'arm64'] },
    ],
  },
  // The Mac App Store build: sandboxed, so no Hardened Runtime; a universal
  // .pkg (the script passes --mac mas --universal).
  mas: {
    type: 'distribution',
    hardenedRuntime: false,
    entitlements: 'electron/entitlements.mas.plist',
    entitlementsInherit: 'electron/entitlements.mas.inherit.plist',
    provisioningProfile: process.env.MAC_PROVISIONING_PROFILE || 'electron/thingglance.mas.provisionprofile',
    category: 'public.app-category.productivity',
  },
  win: {
    extraResources: [MCP_BRIDGE_RESOURCE],
    icon: 'electron/resources/icon.png',
    target: [{ target: 'nsis' }],
  },
  // The installer's name, with no space. electron-builder's default is
  // "${productName} Setup ${version}.${ext}", which GitHub publishes as
  // thingGLANCE.Setup.1.0.0.exe while latest.yml, written before the upload,
  // names thingGLANCE-Setup-1.0.0.exe, a file the release does not have. The
  // dotted name is the one the releases have always carried.
  nsis: {
    artifactName: '${productName}.Setup.${version}.${ext}',
  },
  // The AppImage's own options: forces the arch into every AppImage name (x64
  // otherwise loses its suffix and gets downloaded onto ARM), without renaming
  // the deb, which keeps Debian's name_version_arch.deb.
  appImage: {
    artifactName: '${productName}-${version}-${arch}.${ext}',
  },
  linux: {
    // category is REQUIRED (no mapping exists for the mac category; the app
    // lands in "Other"), icon avoids the generic Electron icon, and the
    // description becomes the launcher tooltip.
    category: 'Office',
    description: "Know what's next for your things: warranties, subscriptions, support windows and the right moment to upgrade.",
    // A folder of NxN.png, not one PNG: electron-builder installs each file as
    // it is under hicolor/<its size>/apps and resizes nothing. The 1024px
    // icon.png landed in hicolor/1024x1024, a folder the theme's index does not
    // list, so a desktop found no icon for the menu entry, the dock or the
    // window (dayGLANCE's 512px icon was found). scripts/gen-desktop-icons.mjs
    // writes the folder.
    icon: 'electron/resources/icons',
    // Names the installed .desktop file for desktopName (package.json,
    // thingglance.desktop) and writes the same name as StartupWMClass, which is what
    // Electron gives the running window as its X11 class and Wayland app_id.
    // Without it StartupWMClass was the productName, which differs in case, so
    // a desktop could not tie the window to its menu entry.
    syncDesktopName: true,
    desktop: {
      entry: {
        Keywords: 'warranty;subscriptions;renewals;devices;household;tracker;',
      },
    },
    // Required by the deb target, which fails the build without it. Public
    // project contact: it ships inside every package.
    maintainer: 'GLANCE Apps <hello@glance-apps.com>',
    // The arch list is explicit: the default is only the build host's arch.
    // Cross-packaging arm64 on x64 is sound while no runtime dependency is
    // native (none ship; see files above).
    target: [
      { target: 'AppImage', arch: ['x64', 'arm64'] },
      { target: 'deb', arch: ['x64', 'arm64'] },
    ],
  },
};
