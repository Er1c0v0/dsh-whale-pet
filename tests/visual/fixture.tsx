import { useSyncExternalStore } from 'react'
import { createRoot } from 'react-dom/client'
import { WhalePet, type WhalePetProps } from '../../src/client/WhalePet.tsx'
import { en, zh, type WhalePetKey } from '../../src/client/locales.ts'
import type { PetRuntimeSnapshot, PetState } from '../../src/client/model.ts'
import { adoptStyles } from '../../src/client/styles.ts'

class Source {
  constructor(readonly snapshot: PetRuntimeSnapshot) {}
  getSnapshot = (): PetRuntimeSnapshot => this.snapshot
  subscribe = (): (() => void) => () => {}
}

const params = new URLSearchParams(location.search)
const state = (params.get('state') ?? 'idle') as PetState
const locale = params.get('locale') === 'zh' ? 'zh' : 'en'
const dictionary = locale === 'zh' ? zh : en
const source = new Source({
  state,
  ...(state === 'needs_input' ? { pendingKind: 'plan-review' as const } : {}),
  ...(state === 'working' ? {
    activity: 'exec_command',
    activityDetail: locale === 'zh' ? '正在检查项目状态' : 'Checking project status',
    activityKind: 'terminal' as const,
    activityCount: 1,
    workingSince: Date.now() - 4200,
  } : {}),
  ...(state === 'blocked' ? { blockedReason: 'agent-error' as const } : {}),
})
const usePet = <T,>(selector: (value: PetRuntimeSnapshot) => T): T => selector(useSyncExternalStore(source.subscribe, source.getSnapshot))
const t = (key: WhalePetKey, values: Record<string, unknown> = {}): string => Object.entries(values).reduce(
  (text, [name, value]) => text.replace(`{${name}}`, String(value)),
  dictionary[key],
)

adoptStyles()
createRoot(document.getElementById('root')!).render(
  <WhalePet {...({ usePet, t } as unknown as WhalePetProps)} />,
)
