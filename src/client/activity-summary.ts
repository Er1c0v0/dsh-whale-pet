import type { WhalePetKey } from './locales.ts'
import type { ActivityKind, PetRuntimeSnapshot } from './model.ts'

export type ActivityTranslator = (key: WhalePetKey, params?: Record<string, unknown>) => string

const SUMMARY_LIMIT = 56

const TERMINAL_TOOLS = new Set(['bash', 'command', 'exec_command', 'shell', 'terminal'])
const DIFF_TOOLS = new Set(['apply_patch', 'edit', 'edit_file', 'write', 'write_file'])

function truncateSummary(text: string): string {
  const characters = Array.from(text)
  return characters.length <= SUMMARY_LIMIT
    ? text
    : `${characters.slice(0, SUMMARY_LIMIT - 1).join('')}…`
}

function toolCategoryKey(activity: string, activityKind: ActivityKind | undefined): WhalePetKey {
  if (activityKind !== undefined) return `activity.summary.${activityKind}`
  const normalized = activity.toLocaleLowerCase('en-US')
  if (TERMINAL_TOOLS.has(normalized)) return 'activity.summary.terminal'
  if (DIFF_TOOLS.has(normalized)) return 'activity.summary.diff'
  return 'activity.summary.generic'
}

export function summarizeActivity(
  snapshot: PetRuntimeSnapshot,
  t: ActivityTranslator,
): string | undefined {
  const detail = snapshot.activityDetail?.replace(/\s+/gu, ' ').trim()
  if (detail !== undefined && detail.length > 0) return truncateSummary(detail)

  if ((snapshot.activityCount ?? 0) > 1) {
    return truncateSummary(t('activity.summary.multi', { count: snapshot.activityCount }))
  }

  if (snapshot.activity !== undefined) {
    return truncateSummary(t(toolCategoryKey(snapshot.activity, snapshot.activityKind)))
  }

  return undefined
}
