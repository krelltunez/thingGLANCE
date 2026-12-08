// The decisions behind the desktop app's update notice and Settings' update
// section (docs/desktop-auto-update.md). After dayGLANCE's
// src/hooks/useAppUpdates.test.jsx and DesktopUpdateSection.test.jsx
// (krelltunez/dayGLANCE@cbe8872): the pure rules, which every path reads.

import { describe, expect, it } from 'vitest'
import type { DesktopBridge, DesktopUpdateSnapshot } from '@/native/desktop'
import { desktopUpdaterPossible, isUpdateSnapshot, releaseNoticeActive, updateInfoFromSnapshot, updateSectionView } from './useAppUpdates'

const snapshot = (over: Partial<DesktopUpdateSnapshot> = {}): DesktopUpdateSnapshot => ({
  supported: true, installsOnQuit: true, phase: 'idle', version: null, percent: null, error: null, checkedAt: null, checkFailed: false,
  autoDownload: true, currentVersion: '1.0.0', releaseUrl: 'https://example.test/releases/latest', ...over,
})

describe('what the corner card shows for an updater snapshot', () => {
  it('a version waiting on the user: to download it, or to restart', () => {
    expect(updateInfoFromSnapshot(snapshot({ phase: 'available', version: '1.1.0', releaseUrl: 'u' }), null))
      .toEqual({ version: '1.1.0', url: 'u', source: 'updater', phase: 'available' })
    expect(updateInfoFromSnapshot(snapshot({ phase: 'ready', version: '1.1.0' }), null)).toMatchObject({ version: '1.1.0', phase: 'ready' })
  })
  it('a .deb’s install in progress: it is waiting on their password', () => {
    expect(updateInfoFromSnapshot(snapshot({ phase: 'installing', version: '1.1.0', installsOnQuit: false }), null))
      .toMatchObject({ version: '1.1.0', source: 'updater', phase: 'installing' })
  })
  it('nothing while it downloads, checks, fails, or is current', () => {
    for (const phase of ['idle', 'checking', 'downloading', 'current', 'error'] as const) {
      expect(updateInfoFromSnapshot(snapshot({ phase, version: '1.1.0' }), null), phase).toBeNull()
    }
  })
  it('nothing for a version the user dismissed, and something again for the next one', () => {
    expect(updateInfoFromSnapshot(snapshot({ phase: 'ready', version: '1.1.0' }), '1.1.0')).toBeNull()
    expect(updateInfoFromSnapshot(snapshot({ phase: 'ready', version: '1.2.0' }), '1.1.0')).not.toBeNull()
  })
  it('nothing from a build that does not update itself, or before any answer', () => {
    expect(updateInfoFromSnapshot(snapshot({ supported: false, phase: 'ready', version: '1.1.0' }), null)).toBeNull()
    expect(updateInfoFromSnapshot(null, null)).toBeNull()
  })
})

describe('when the release notice runs', () => {
  it('always where there is no updater', () => {
    expect(releaseNoticeActive(false, null)).toBe(true)
  })
  it('not beside a working updater, and not before the main process has answered', () => {
    expect(releaseNoticeActive(true, snapshot())).toBe(false)
    expect(releaseNoticeActive(null, null)).toBe(false)
  })
  it('beside the updater while its feed is not answering', () => {
    expect(releaseNoticeActive(true, snapshot({ checkFailed: true }))).toBe(true)
  })
})

describe('whether a window could have an updater', () => {
  const bridge = (isMAS: boolean, updater: unknown) => ({ info: { platform: 'darwin', version: '1.0.0', isMAS, secureStorage: true }, updater }) as unknown as DesktopBridge
  it('needs the desktop bridge with the updater group, and not the Mac App Store build', () => {
    expect(desktopUpdaterPossible(null)).toBe(false)
    expect(desktopUpdaterPossible(bridge(false, { get: async () => null }))).toBe(true)
    expect(desktopUpdaterPossible(bridge(true, { get: async () => null }))).toBe(false)
    expect(desktopUpdaterPossible(bridge(false, undefined))).toBe(false)
  })
  it('takes only a snapshot from main', () => {
    expect(isUpdateSnapshot(snapshot())).toBe(true)
    expect(isUpdateSnapshot(null)).toBe(false)
    expect(isUpdateSnapshot({ phase: 'ready' })).toBe(false)
  })
})

describe('which parts of the Settings section a snapshot shows', () => {
  it('a notice for a state that says or asks something, nothing while idle or current', () => {
    expect(updateSectionView(snapshot({ phase: 'available', version: '1.1.0' }), null)).toMatchObject({ notice: 'available', dismissible: true, busy: false })
    expect(updateSectionView(snapshot({ phase: 'downloading', version: '1.1.0' }), null)).toMatchObject({ notice: 'downloading', dismissible: false, busy: true })
    expect(updateSectionView(snapshot({ phase: 'ready', version: '1.1.0' }), null)).toMatchObject({ notice: 'ready', dismissible: true })
    expect(updateSectionView(snapshot({ phase: 'error', version: '1.1.0' }), null)).toMatchObject({ notice: 'error', dismissible: false })
    expect(updateSectionView(snapshot({ phase: 'idle' }), null)).toMatchObject({ notice: null, status: null })
    expect(updateSectionView(snapshot({ phase: 'current' }), null)).toMatchObject({ notice: null, status: 'current' })
    expect(updateSectionView(snapshot({ phase: 'checking' }), null)).toMatchObject({ notice: null, status: 'checking', busy: true })
  })
  it('an install in progress is shown, dismissed or not, and nothing else can be started', () => {
    const installing = snapshot({ phase: 'installing', version: '1.1.0', installsOnQuit: false })
    expect(updateSectionView(installing, null)).toMatchObject({ notice: 'installing', dismissible: false, busy: true })
    expect(updateSectionView(installing, '1.1.0')).toMatchObject({ notice: 'installing', busy: true })
  })
  it('a dismissed .deb update does not claim to install on quit: it waits', () => {
    expect(updateSectionView(snapshot({ phase: 'ready', version: '1.1.0', installsOnQuit: false }), '1.1.0')).toMatchObject({ notice: null, status: 'ready' })
    expect(updateSectionView(snapshot({ phase: 'ready', version: '1.1.0', installsOnQuit: true }), '1.1.0')).toMatchObject({ notice: null, status: 'installsOnQuit' })
  })
  it('a dismissed version drops to the status line, and only that version', () => {
    expect(updateSectionView(snapshot({ phase: 'ready', version: '1.1.0' }), '1.1.0')).toMatchObject({ notice: null, status: 'installsOnQuit' })
    expect(updateSectionView(snapshot({ phase: 'available', version: '1.1.0' }), '1.1.0')).toMatchObject({ notice: null, status: 'available' })
    expect(updateSectionView(snapshot({ phase: 'ready', version: '1.2.0' }), '1.1.0')).toMatchObject({ notice: 'ready', status: null })
  })
  it('a download or a failure is shown even for a dismissed version', () => {
    expect(updateSectionView(snapshot({ phase: 'downloading', version: '1.1.0' }), '1.1.0').notice).toBe('downloading')
    expect(updateSectionView(snapshot({ phase: 'error', version: '1.1.0' }), '1.1.0').notice).toBe('error')
  })
})
