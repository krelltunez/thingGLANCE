// How the desktop app learns that a newer version exists, and, in the builds
// that can, how it installs it. After dayGLANCE's src/hooks/useAppUpdates.js
// (krelltunez/dayGLANCE@cbe8872), adapted to this app's release notice.
//
// Two paths:
//
//  - The in-app updater (direct-download builds: Windows, macOS, the Linux
//    AppImage and .deb). The main process owns it (electron/appUpdater.ts);
//    `useDesktopUpdater` mirrors its snapshot and exposes the four things the
//    page can ask for. docs/desktop-auto-update.md is the design.
//  - The release notice the desktop app has always had: every 6 hours and on
//    return to the app, main reads the repository's latest GitHub release
//    (electron/updateCheck.ts), and a card in the corner links to it. It runs
//    where there is no updater (a development run, an unpacked directory).
//
// The notice is also the updater's fallback: while the updater's last check
// got no answer from its feed (offline, or a release published without its
// update files), the notice runs as well, so a broken feed costs the in-app
// install and not the news that a version exists.
//
// Neither runs on the web, on a phone, or in the Mac App Store build (the
// store delivers its updates and allows no other mechanism, nor a link to
// another download). Either way the corner card shows one answer
// (`useAppUpdates`); `source` says which path it came from.

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { desktopBridge, type DesktopBridge, type DesktopUpdateSnapshot } from '@/native/desktop'

const CHECK_EVERY_MS = 6 * 60 * 60 * 1000
const FIRST_CHECK_MS = 15 * 1000
const DISMISSED_KEY = 'tg_update_dismissed'

export interface UpdateNotice {
  version: string
  url: string
  /** 'updater': the in-app updater has it (Settings › About installs it). 'release': the release notice. */
  source: 'updater' | 'release'
  /** The updater's phase, for the card's words. */
  phase?: 'available' | 'ready' | 'installing'
}

/** Whether this window could have an updater behind it. The main process has the final say. */
export function desktopUpdaterPossible(bridge: DesktopBridge | null): boolean {
  return !!bridge && bridge.info.isMAS !== true && typeof bridge.updater?.get === 'function'
}

export function isUpdateSnapshot(value: unknown): value is DesktopUpdateSnapshot {
  return !!value && typeof value === 'object' && typeof (value as { supported?: unknown }).supported === 'boolean'
}

/**
 * What the corner card shows for an updater snapshot: a version that is
 * waiting on the user (to download it, or to restart) and that they have not
 * dismissed. A download in progress asks nothing of them, so it shows nothing;
 * an install in progress is theirs (a .deb's is waiting on their password).
 */
export function updateInfoFromSnapshot(snapshot: DesktopUpdateSnapshot | null, dismissedVersion: string | null): UpdateNotice | null {
  if (!snapshot?.supported) return null
  if (snapshot.phase !== 'available' && snapshot.phase !== 'ready' && snapshot.phase !== 'installing') return null
  if (!snapshot.version || snapshot.version === dismissedVersion) return null
  return { version: snapshot.version, url: snapshot.releaseUrl, source: 'updater', phase: snapshot.phase }
}

/**
 * Whether the release notice runs: always where there is no updater, and
 * beside the updater while its feed is not answering. Not before the main
 * process has said which this build is.
 */
export function releaseNoticeActive(supported: boolean | null, snapshot: DesktopUpdateSnapshot | null): boolean {
  if (supported === false) return true
  return supported === true && snapshot?.checkFailed === true
}

export type UpdateSectionNotice = 'available' | 'downloading' | 'ready' | 'installing' | 'error'
export type UpdateSectionStatus = 'checking' | 'current' | 'installsOnQuit' | 'ready' | 'available'

/**
 * Which of Settings' update parts a snapshot shows:
 *
 *  - `notice`: the highlighted box, for a state that has something to say or
 *    to ask (an update on offer, a download running, a restart, a failure).
 *    Dismissing hides it for that version only, and only where it was asking.
 *  - `status`: the quiet line beside the Check button. A dismissed update
 *    that is ready says what happens to it: it installs on quit, or (a .deb,
 *    whose install asks for a password) it waits, and a check brings its
 *    Restart button back.
 */
export function updateSectionView(snapshot: Pick<DesktopUpdateSnapshot, 'phase' | 'version' | 'installsOnQuit'>, dismissedVersion: string | null): {
  notice: UpdateSectionNotice | null
  status: UpdateSectionStatus | null
  dismissible: boolean
  busy: boolean
} {
  const { phase, version } = snapshot
  const dismissed = !!version && version === dismissedVersion
  let notice: UpdateSectionNotice | null = null
  if (phase === 'downloading' || phase === 'installing' || phase === 'error') notice = phase
  else if ((phase === 'available' || phase === 'ready') && !dismissed) notice = phase

  let status: UpdateSectionStatus | null = null
  if (phase === 'checking') status = 'checking'
  else if (phase === 'current') status = 'current'
  else if (phase === 'ready' && dismissed) status = snapshot.installsOnQuit === false ? 'ready' : 'installsOnQuit'
  else if (phase === 'available' && dismissed) status = 'available'

  return {
    notice,
    status,
    dismissible: notice === 'available' || notice === 'ready',
    busy: phase === 'checking' || phase === 'downloading' || phase === 'installing',
  }
}

// The dismissed version, one value for the corner card and Settings: a check
// the user asks for in Settings brings back what the card had hidden.
const dismissedListeners = new Set<() => void>()
let dismissed: string | null = (() => { try { return localStorage.getItem(DISMISSED_KEY) } catch { return null } })()

export function setDismissedUpdate(version: string | null): void {
  dismissed = version
  try {
    if (version) localStorage.setItem(DISMISSED_KEY, version)
    else localStorage.removeItem(DISMISSED_KEY)
  } catch { /* this session only */ }
  dismissedListeners.forEach((fn) => fn())
}

export function useDismissedUpdate(): string | null {
  return useSyncExternalStore((fn) => { dismissedListeners.add(fn); return () => { dismissedListeners.delete(fn) } }, () => dismissed)
}

export interface DesktopUpdaterState {
  /** Whether this build updates itself: null until the main process answers. */
  supported: boolean | null
  snapshot: DesktopUpdateSnapshot | null
  check(): Promise<unknown>
  download(): Promise<unknown>
  install(): Promise<unknown>
  setAutoDownload(value: boolean): Promise<unknown>
}

/** The updater's snapshot, mirrored from main, and the page's four requests. */
export function useDesktopUpdater(): DesktopUpdaterState {
  const possible = desktopUpdaterPossible(desktopBridge())
  const [snapshot, setSnapshot] = useState<DesktopUpdateSnapshot | null>(null)
  const [supported, setSupported] = useState<boolean | null>(possible ? null : false)

  useEffect(() => {
    const updater = desktopBridge()?.updater
    if (!possible || !updater) return
    let live = true
    const accept = (value: unknown) => {
      if (!live || !isUpdateSnapshot(value)) return
      setSnapshot(value)
      setSupported(value.supported)
    }
    // Subscribe before asking, so a change between the two is not lost.
    const unsubscribe = updater.onState(accept)
    updater.get()
      .then((value) => {
        if (!live) return
        if (isUpdateSnapshot(value)) accept(value)
        else setSupported(false)
      })
      // No handler behind the channel: this build has no updater.
      .catch(() => { if (live) setSupported(false) })
    return () => { live = false; unsubscribe() }
  }, [possible])

  const call = useCallback(async (run: (u: DesktopBridge['updater']) => Promise<unknown>) => {
    const updater = desktopBridge()?.updater
    if (!updater) return null
    try {
      const value = await run(updater)
      if (isUpdateSnapshot(value)) setSnapshot(value)
      return value
    } catch {
      return null
    }
  }, [])

  const check = useCallback(() => call((u) => u.check()), [call])
  const download = useCallback(() => call((u) => u.download()), [call])
  const install = useCallback(() => call((u) => u.install()), [call])
  const setAutoDownload = useCallback((value: boolean) => {
    setSnapshot((s) => (s ? { ...s, autoDownload: value } : s))
    return call((u) => u.setAutoDownload(value))
  }, [call])

  return { supported, snapshot, check, download, install, setAutoDownload }
}

/**
 * The one answer the corner card shows: what the updater has waiting, else
 * the release notice. Dismissing hides that version for good; a newer one
 * shows again.
 */
export function useAppUpdates(): { update: UpdateNotice | null; dismiss: () => void } {
  const { supported, snapshot } = useDesktopUpdater()
  const dismissedVersion = useDismissedUpdate()

  // The release notice, where there is no updater or its feed is not answering.
  const bridge = desktopBridge()
  const noticeActive = !!bridge && !bridge.info.isMAS && releaseNoticeActive(supported, snapshot)
  const [release, setRelease] = useState<{ version: string; url: string } | null>(null)
  useEffect(() => {
    const desktop = desktopBridge()
    if (!noticeActive || !desktop) { setRelease(null); return }
    let live = true
    const check = () => {
      desktop.shell.latestRelease().then((r) => { if (live) setRelease(r) }).catch(() => {})
    }
    const first = setTimeout(check, FIRST_CHECK_MS)
    const every = setInterval(check, CHECK_EVERY_MS)
    const onVisible = () => { if (document.visibilityState === 'visible') check() }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      live = false
      clearTimeout(first)
      clearInterval(every)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [noticeActive])

  // Until the main process has answered, nothing is known either way.
  let update: UpdateNotice | null = null
  if (supported !== null) {
    const fromUpdater = supported ? updateInfoFromSnapshot(snapshot, dismissedVersion) : null
    const fromNotice = release && release.version !== dismissedVersion ? { ...release, source: 'release' as const } : null
    update = fromUpdater ?? fromNotice
  }

  const version = update?.version ?? null
  const dismiss = useCallback(() => { if (version) setDismissedUpdate(version) }, [version])
  return { update, dismiss }
}
