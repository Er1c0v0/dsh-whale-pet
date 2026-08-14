import type { ClientContext } from '@deepseek-ai/dsh-client-runtime/client'
import type {} from '@deepseek-ai/dsh-client-ui-layout/client'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import { WhalePet, type WhalePetInjected } from './WhalePet.tsx'
import { en, NS, zh } from './locales.ts'
import { PetRuntimeSource } from './runtime-source.ts'
import { adoptStyles } from './styles.ts'

export const inject = ['slots', 'sessions', 'locale']

export function apply(ctx: ClientContext): void {
  const source = new PetRuntimeSource(ctx.sessions)
  ctx.effect(() => () => { source.dispose() }, 'dsh-whale-pet: runtime source')
  ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'dsh-whale-pet: dictionaries')
  ctx.effect(() => adoptStyles(), 'dsh-whale-pet: styles')
  ctx.slots.inject('shell.overlay', () => ctx.slots.register({
    name: 'shell.overlay',
    id: 'whale-pet',
    order: 100,
    locale: NS,
    inject: (): WhalePetInjected => ({ hooks: { pet: source } }),
  }, WhalePet))
}

export type { PetPreferencesV1, PetRuntimeSnapshot, PetState } from './model.ts'
