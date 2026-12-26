import { ArrowDownToLine, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useAppUpdates } from '@/state/useAppUpdates'
import { useUI } from '@/state/ui'

// A small card in the corner when a newer desktop release is waiting on the
// user. From the release notice (no in-app updater, or its feed not
// answering), Download opens the release page in the browser. From the
// in-app updater (docs/desktop-auto-update.md), the card opens Settings ›
// About, where the update is downloaded or installed.
export function UpdateNotice() {
  const { t } = useTranslation()
  const ui = useUI()
  const { update, dismiss } = useAppUpdates()
  if (!update) return null
  const fromUpdater = update.source === 'updater'
  const text = update.phase === 'ready' ? t('update.ready', { version: update.version })
    : update.phase === 'installing' ? t('update.installing', { version: update.version })
      : t('update.available', { version: update.version })
  const act = () => {
    if (fromUpdater) ui.open({ type: 'settings', section: 'about' })
    else { window.open(update.url, '_blank'); dismiss() }
  }
  return (
    <div role="status" className="fixed bottom-4 right-[calc(env(safe-area-inset-right)_+_1rem)] z-[70] flex max-w-xs items-center gap-3 rounded-xl border border-line/15 bg-panel py-2.5 pl-4 pr-2 shadow-lg">
      <ArrowDownToLine size={16} className="shrink-0 text-accent" />
      <p className="min-w-0 flex-1 text-sm text-ink">{text}</p>
      <button type="button" className="btn-primary shrink-0 !px-3 !py-1.5 !text-xs" onClick={act}>{fromUpdater ? t('update.details') : t('update.download')}</button>
      <button type="button" className="shrink-0 rounded-lg p-1.5 text-faint hover:text-ink" aria-label={t('update.dismiss')} onClick={dismiss}><X size={14} /></button>
    </div>
  )
}
