// Settings › About in a desktop build that updates itself: the notice for
// each state of the updater, the manual check, and the automatic-download
// switch. After dayGLANCE's src/components/DesktopUpdateSection.test.jsx
// (krelltunez/dayGLANCE@cbe8872), rendered to markup with the hooks stubbed.

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { DesktopUpdateSnapshot } from '@/native/desktop'
import type { DesktopUpdaterState } from '@/state/useAppUpdates'

let updater: DesktopUpdaterState
let dismissed: string | null = null
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string, vars?: Record<string, unknown>) => (vars ? `${key}(${Object.values(vars).join(',')})` : key) }),
}))
vi.mock('@/state/useAppUpdates', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/state/useAppUpdates')>()),
  useDesktopUpdater: () => updater,
  useDismissedUpdate: () => dismissed,
}))
const { DesktopUpdateSection } = await import('./DesktopUpdateSection')

const snapshot = (over: Partial<DesktopUpdateSnapshot> = {}): DesktopUpdateSnapshot => ({
  supported: true, installsOnQuit: true, phase: 'idle', version: null, percent: null, error: null, checkedAt: null, checkFailed: false,
  autoDownload: true, currentVersion: '1.0.0', releaseUrl: 'https://example.test/r', ...over,
})
const stub = (snap: DesktopUpdateSnapshot | null, supported: boolean | null = true): DesktopUpdaterState => ({
  supported, snapshot: snap, check: vi.fn(), download: vi.fn(), install: vi.fn(), setAutoDownload: vi.fn(),
})
const html = (snap: DesktopUpdateSnapshot, dismissedVersion: string | null = null) => {
  updater = stub(snap)
  dismissed = dismissedVersion
  return renderToStaticMarkup(<DesktopUpdateSection />)
}

beforeEach(() => { dismissed = null })

describe('DesktopUpdateSection', () => {
  it('renders nothing where the build does not update itself, or before the first answer', () => {
    updater = stub(snapshot(), false)
    expect(renderToStaticMarkup(<DesktopUpdateSection />)).toBe('')
    updater = stub(snapshot(), null)
    expect(renderToStaticMarkup(<DesktopUpdateSection />)).toBe('')
    updater = stub(null, true)
    expect(renderToStaticMarkup(<DesktopUpdateSection />)).toBe('')
  })

  it('idle: the check button and the switch, no notice', () => {
    const out = html(snapshot())
    expect(out).toContain('data-desktop-update-check')
    expect(out).toContain('settings.about.update.autoDownload')
    expect(out).toContain('aria-checked="true"')
    expect(out).not.toContain('data-desktop-update-notice')
  })

  it('available: the version, the running version, a download button and the release link', () => {
    const out = html(snapshot({ phase: 'available', version: '1.1.0' }))
    expect(out).toContain('data-desktop-update-notice="available"')
    expect(out).toContain('settings.about.update.available(1.1.0)')
    expect(out).toContain('settings.about.update.currentVersion(1.0.0)')
    expect(out).toContain('data-desktop-update-download')
    expect(out).toContain('href="https://example.test/r"')
    expect(out).toContain('data-desktop-update-dismiss')
  })

  it('downloading: progress, the check button disabled, nothing to dismiss', () => {
    const out = html(snapshot({ phase: 'downloading', version: '1.1.0', percent: 42 }))
    expect(out).toContain('settings.about.update.downloading(1.1.0,42)')
    expect(out).toMatch(/role="progressbar"[^>]*aria-valuenow="42"/)
    expect(out).toContain('width:42%')
    expect(out).toMatch(/data-desktop-update-check="true"[^>]*disabled/)
    expect(out).not.toContain('data-desktop-update-dismiss')
  })

  it('ready: a restart button, and that it installs on quit anyway', () => {
    const out = html(snapshot({ phase: 'ready', version: '1.1.0' }))
    expect(out).toContain('settings.about.update.ready(1.1.0)')
    expect(out).toMatch(/settings\.about\.update\.readyHint</)
    expect(out).toContain('data-desktop-update-restart')
    expect(out).not.toContain('settings.about.update.readyHintPackage')
    expect(out).not.toContain('data-desktop-update-install-failed')
    expect(out).toMatch(/settings\.about\.update\.autoDownloadHint</)
  })

  it('installing, where restarting installs it for itself (macOS): that it restarts when ready, no word of a password', () => {
    const out = html(snapshot({ phase: 'installing', version: '1.1.0' }))
    expect(out).toContain('settings.about.update.installing(1.1.0)')
    expect(out).toContain('settings.about.update.installingHintRestart')
    expect(out).not.toMatch(/settings\.about\.update\.installingHint</)
    expect(out).not.toContain('data-desktop-update-restart')
  })

  it('a failed restart (macOS): the reason and the release page, no word of a .deb', () => {
    const out = html(snapshot({ phase: 'ready', version: '1.1.0', error: 'Code signature did not pass validation' }))
    expect(out).toContain('settings.about.update.installFailedRestart')
    expect(out).not.toMatch(/settings\.about\.update\.installFailed</)
    expect(out).toMatch(/data-desktop-update-error="true">Code signature did not pass validation</)
    expect(out).toContain('data-desktop-update-restart')
  })

  describe('a .deb, which the system installs behind its password prompt', () => {
    const deb = (over: Partial<DesktopUpdateSnapshot>) => snapshot({ version: '1.1.0', installsOnQuit: false, ...over })

    it('ready: says the system will ask for a password, and never that it installs on quit', () => {
      const out = html(deb({ phase: 'ready' }))
      expect(out).toContain('settings.about.update.readyHintPackage')
      expect(out).not.toMatch(/settings\.about\.update\.readyHint</)
      expect(out).toContain('data-desktop-update-restart')
      expect(out).toContain('settings.about.update.autoDownloadHintPackage')
      expect(out).not.toMatch(/settings\.about\.update\.autoDownloadHint</)
    })

    it('installing: says to enter the password, with nothing to press', () => {
      const out = html(deb({ phase: 'installing' }))
      expect(out).toContain('data-desktop-update-notice="installing"')
      expect(out).toMatch(/settings\.about\.update\.installingHint</)
      expect(out).not.toContain('data-desktop-update-restart')
      expect(out).not.toContain('data-desktop-update-dismiss')
      expect(out).toMatch(/data-desktop-update-check="true"[^>]*disabled/)
    })

    it('a failed install: still ready to try again, with apt’s reason and the release page', () => {
      const out = html(deb({ phase: 'ready', error: 'E: Could not get lock /var/lib/dpkg/lock-frontend' }))
      expect(out).toContain('data-desktop-update-notice="ready"')
      expect(out).toMatch(/settings\.about\.update\.installFailed</)
      expect(out).toMatch(/data-desktop-update-error="true">E: Could not get lock \/var\/lib\/dpkg\/lock-frontend</)
      expect(out).toContain('data-desktop-update-restart')
      expect(out).toContain('href="https://example.test/r"')
    })

    it('dismissed: one quiet line that it is ready, not that it installs on quit', () => {
      const out = html(deb({ phase: 'ready' }), '1.1.0')
      expect(out).not.toContain('data-desktop-update-notice')
      expect(out).toContain('settings.about.update.ready(1.1.0)')
      expect(out).not.toContain('settings.about.update.installsOnQuit')
    })
  })

  it('error: the failure, its one line, a retry and the release page', () => {
    const out = html(snapshot({ phase: 'error', version: '1.1.0', error: 'sha512 checksum mismatch' }))
    expect(out).toContain('settings.about.update.failed')
    expect(out).toMatch(/data-desktop-update-error="true">sha512 checksum mismatch</)
    expect(out).toContain('data-desktop-update-retry')
    expect(out).toContain('href="https://example.test/r"')
  })

  it('up to date: says so, with when it last checked', () => {
    const out = html(snapshot({ phase: 'current', checkedAt: Date.UTC(2026, 11, 4, 12, 0) }))
    expect(out).toContain('settings.about.update.upToDate')
    expect(out).toContain('settings.about.update.lastChecked(')
  })

  it('a dismissed ready version is one quiet line, and the switch shows off when it is off', () => {
    const out = html(snapshot({ phase: 'ready', version: '1.1.0', autoDownload: false }), '1.1.0')
    expect(out).not.toContain('data-desktop-update-notice')
    expect(out).toContain('settings.about.update.installsOnQuit(1.1.0)')
    expect(out).toContain('aria-checked="false"')
  })
})
