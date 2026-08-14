import type { Context } from '@deepseek-ai/cordis'

export const name = 'dsh-whale-pet'

/**
 * The host half is intentionally inert. Loading this bundle entry makes its
 * declared browser half discoverable to the Harness client-module registry.
 */
export function apply(ctx: Context): void { void ctx }
