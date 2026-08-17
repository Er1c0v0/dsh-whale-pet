import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots'
import type { ReactElement } from 'react'
import type { WhalePetKey } from './locales.ts'
import type { PetRuntimeSnapshot } from './model.ts'

export interface PetPanelProps {
  t: PropsLocale<'whale-pet'>['t']
  snapshot: PetRuntimeSnapshot
  stateLabel: string
  activityText: string
  elapsed: number
  horizontal: 'left' | 'right'
  vertical: 'above' | 'below'
  onClose: () => void
  onReset: () => void
  onCollapse: () => void
}

export function PetPanel({
  t,
  snapshot,
  stateLabel,
  activityText,
  elapsed,
  horizontal,
  vertical,
  onClose,
  onReset,
  onCollapse,
}: PetPanelProps): ReactElement {
  return (
    <section
      className="dwp-panel"
      aria-label={t('panel.title')}
      data-horizontal={horizontal}
      data-vertical={vertical}
    >
      <header className="dwp-panelHeader">
        <div>
          <div className="dwp-title">{t('panel.title')}</div>
          <div className="dwp-state">{stateLabel}</div>
        </div>
        <button className="dwp-control dwp-close" type="button" aria-label={t('close')} onClick={onClose}>×</button>
      </header>
      <dl className="dwp-meta">
        {snapshot.pendingKind !== undefined && (
          <><dt>{stateLabel}</dt><dd>{t(`pending.${snapshot.pendingKind}` as WhalePetKey)}</dd></>
        )}
        <dt>{t('activity.label')}</dt><dd>{activityText}</dd>
        {snapshot.workingSince !== undefined && (
          <><dt>{t('elapsed.label')}</dt><dd>{t('elapsed.value', { seconds: elapsed })}</dd></>
        )}
      </dl>
      <div className="dwp-actions">
        <button className="dwp-control" type="button" onClick={onReset}>{t('reset')}</button>
        <button className="dwp-control" type="button" onClick={onCollapse}>{t('collapse')}</button>
      </div>
    </section>
  )
}
