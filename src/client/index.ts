import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-layout/client'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import { WhalePet, type WhalePetInjected } from './WhalePet.tsx'
import { en, NS, zh } from './locales.ts'
import { PetRuntimeSource } from './runtime-source.ts'
import { adoptStyles } from './styles.ts'

export const inject = ['slots', 'sessions', 'uiSession', 'uiConversation', 'locale']

export function apply(ctx: Context): void {
  const source = new PetRuntimeSource(ctx)
  ctx.effect(() => () => { source.dispose() }, 'dsh-whale-pet: runtime source')
  for (const [locale, dictionary] of Object.entries({ zh, en })) {
    ctx.effect(() => ctx.locale.register(NS, locale, dictionary), 'dsh-whale-pet: dictionary')
  }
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
