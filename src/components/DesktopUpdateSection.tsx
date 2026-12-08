import { Download, ExternalLink, LoaderCircle, RefreshCw, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { fmtMoment } from '@/core/dates'
import { setDismissedUpdate, updateSectionView, useDesktopUpdater, useDismissedUpdate } from '@/state/useAppUpdates'
import { Toggle } from './ui'

// Settings › About, in the desktop builds that update themselves (Windows,
// macOS, the Linux AppImage and .deb): what the updater is doing, the button
// that finishes it, a manual check, and whether new versions download on
// their own. The main process owns all of it (electron/appUpdater.ts); this
// shows the snapshot and sends the user's four requests. After dayGLANCE's
// src/components/DesktopUpdateSection.jsx (krelltunez/dayGLANCE@cbe8872).
// A build that does not update itself (and the Mac App Store build, which
// never asks) shows nothing here.
export function DesktopUpdateSection() {
  const { t } = useTranslation()
  const updater = useDesktopUpdater()
  const dismissedVersion = useDismissedUpdate()
  const snapshot = updater.snapshot
  if (updater.supported !== true || !snapshot) return null

  const view = updateSectionView(snapshot, dismissedVersion)
  const { version, percent } = snapshot
  // A .deb: the system installs it and asks for a password, so it goes in
  // when the user restarts to update and never on quit.
  const viaPackageManager = snapshot.installsOnQuit === false

  // A check the user asks for shows what it finds, a dismissed version included.
  const checkNow = () => {
    setDismissedUpdate(null)
    void updater.check()
  }
  const retry = () => (version ? void updater.download() : checkNow())

  const hint = 'mt-1 text-xs leading-relaxed text-dim'
  const errorLine = 'mt-1 break-words font-mono text-[11px] text-faint'
  const releaseLink = (
    <a href={snapshot.releaseUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-xs font-medium text-accent hover:underline">
      <ExternalLink size={12} /> {t('settings.about.update.releaseNotes')}
    </a>
  )
  const statusText = view.status && {
    checking: t('settings.about.update.checking'),
    current: t('settings.about.update.upToDate'),
    installsOnQuit: t('settings.about.update.installsOnQuit', { version }),
    ready: t('settings.about.update.ready', { version }),
    available: t('settings.about.update.available', { version }),
  }[view.status]

  return (
    // Settings' Block, drawn here so the whole of it is absent where there is no updater.
    <section className="rounded-xl border border-line/10 bg-bg/40 p-4">
      <h3 className="text-sm font-semibold text-ink">{t('settings.about.update.title')}</h3>
      <div className="mt-3 space-y-3" data-desktop-update={snapshot.phase}>
        {view.notice && (
          <div data-desktop-update-notice={view.notice} className="flex items-start gap-2 rounded-xl border border-accent/25 bg-accent/[0.06] p-3">
            <div className="min-w-0 flex-1">
              {view.notice === 'available' && (
                <>
                  <p className="text-sm font-medium text-ink">{t('settings.about.update.available', { version })}</p>
                  <p className={hint}>{t('settings.about.update.currentVersion', { version: snapshot.currentVersion })}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    <button type="button" className="btn-primary" data-desktop-update-download onClick={() => void updater.download()}><Download size={15} /> {t('settings.about.update.download')}</button>
                    {releaseLink}
                  </div>
                </>
              )}
              {view.notice === 'downloading' && (
                <>
                  <p className="text-sm font-medium text-ink" aria-live="polite">{t('settings.about.update.downloading', { version, percent: percent ?? 0 })}</p>
                  <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent ?? 0} className="mt-2 h-1.5 overflow-hidden rounded-full bg-line/10">
                    <div className="h-full bg-accent transition-[width] duration-300" style={{ width: `${percent ?? 0}%` }} />
                  </div>
                </>
              )}
              {view.notice === 'ready' && (
                <>
                  <p className="text-sm font-medium text-ink">{t('settings.about.update.ready', { version })}</p>
                  <p className={hint}>{t(viaPackageManager ? 'settings.about.update.readyHintPackage' : 'settings.about.update.readyHint')}</p>
                  {snapshot.error && (
                    <>
                      <p className={hint} data-desktop-update-install-failed>{t(viaPackageManager ? 'settings.about.update.installFailed' : 'settings.about.update.installFailedRestart')}</p>
                      <p className={errorLine} data-desktop-update-error>{snapshot.error}</p>
                    </>
                  )}
                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    <button type="button" className="btn-primary" data-desktop-update-restart onClick={() => void updater.install()}><RefreshCw size={15} /> {t('settings.about.update.restart')}</button>
                    {releaseLink}
                  </div>
                </>
              )}
              {view.notice === 'installing' && (
                <>
                  <p className="flex items-center gap-2 text-sm font-medium text-ink" aria-live="polite"><LoaderCircle size={14} className="animate-spin" /> {t('settings.about.update.installing', { version })}</p>
                  <p className={hint}>{t(viaPackageManager ? 'settings.about.update.installingHint' : 'settings.about.update.installingHintRestart')}</p>
                </>
              )}
              {view.notice === 'error' && (
                <>
                  <p className="text-sm font-medium text-ink">{t('settings.about.update.failed')}</p>
                  <p className={hint}>{t('settings.about.update.failedHint')}</p>
                  {snapshot.error && <p className={errorLine} data-desktop-update-error>{snapshot.error}</p>}
                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    <button type="button" className="btn-primary" data-desktop-update-retry onClick={retry}><RefreshCw size={15} /> {t('settings.about.update.retry')}</button>
                    {releaseLink}
                  </div>
                </>
              )}
            </div>
            {view.dismissible && version && (
              <button type="button" className="shrink-0 rounded-lg p-1.5 text-faint hover:text-ink" data-desktop-update-dismiss aria-label={t('settings.about.update.dismiss')} onClick={() => setDismissedUpdate(version)}>
                <X size={14} />
              </button>
            )}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className="btn" data-desktop-update-check disabled={view.busy} onClick={checkNow}>
            <RefreshCw size={15} className={view.status === 'checking' ? 'animate-spin' : ''} /> {t('settings.about.update.check')}
          </button>
          <div className="min-w-0 text-xs text-dim" data-desktop-update-status={view.status ?? ''} aria-live="polite">
            {statusText && <p>{statusText}</p>}
            {snapshot.checkedAt && view.status !== 'checking' && <p>{t('settings.about.update.lastChecked', { time: fmtMoment(snapshot.checkedAt, 'date-time') })}</p>}
          </div>
        </div>
        <Toggle
          checked={snapshot.autoDownload}
          onChange={(on) => void updater.setAutoDownload(on)}
          label={t('settings.about.update.autoDownload')}
          hint={t(viaPackageManager ? 'settings.about.update.autoDownloadHintPackage' : 'settings.about.update.autoDownloadHint')}
        />
      </div>
    </section>
  )
}
