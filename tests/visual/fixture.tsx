import { useSyncExternalStore } from 'react'
import { createRoot } from 'react-dom/client'
import { WhalePet, type WhalePetProps } from '../../src/client/WhalePet.tsx'
import { en, type WhalePetKey } from '../../src/client/locales.ts'
import type { PetRuntimeSnapshot, PetState } from '../../src/client/model.ts'
import { adoptStyles } from '../../src/client/styles.ts'

class Source {
  constructor(readonly snapshot: PetRuntimeSnapshot) {}
  getSnapshot = (): PetRuntimeSnapshot => this.snapshot
  subscribe = (): (() => void) => () => {}
}

const params = new URLSearchParams(location.search)
const state = (params.get('state') ?? 'idle') as PetState
const source = new Source({
  state,
  ...(state === 'needs_input' ? { pendingKind: 'plan-review' as const } : {}),
  ...(state === 'working' ? { activity: 'exec_command', workingSince: Date.now() - 4200 } : {}),
})
const usePet = <T,>(selector: (value: PetRuntimeSnapshot) => T): T => selector(useSyncExternalStore(source.subscribe, source.getSnapshot))
const t = (key: WhalePetKey, values: Record<string, unknown> = {}): string => Object.entries(values).reduce(
  (text, [name, value]) => text.replace(`{${name}}`, String(value)),
  en[key],
)

adoptStyles()
createRoot(document.getElementById('root')!).render(
  <WhalePet {...({ usePet, t } as unknown as WhalePetProps)} />,
)
