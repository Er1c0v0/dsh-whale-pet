import { describe, expect, it } from 'vitest'
import { summarizeActivity } from '../src/client/activity-summary.ts'
import { en, zh, type WhalePetKey } from '../src/client/locales.ts'

function translate(dictionary: Record<WhalePetKey, string>, key: WhalePetKey, params: Record<string, unknown> = {}): string {
  return Object.entries(params).reduce(
    (text, [name, value]) => text.replace(`{${name}}`, String(value)),
    dictionary[key],
  )
}

const enTranslator = (key: WhalePetKey, params?: Record<string, unknown>): string => translate(en, key, params)
const zhTranslator = (key: WhalePetKey, params?: Record<string, unknown>): string => translate(zh, key, params)

describe('activity summary', () => {
  it('trusts provider-neutral call view detail before every fallback', () => {
    const snapshot = {
      state: 'working' as const,
      activity: 'exec_command',
      activityDetail: '  Run   all project checks  ',
      activityKind: 'terminal' as const,
      activityCount: 3,
    }
    expect(summarizeActivity(snapshot, zhTranslator)).toBe('Run all project checks')
    expect(summarizeActivity(snapshot, enTranslator)).toBe('Run all project checks')
  })

  it('localizes the real parallel tool count when no detail exists', () => {
    expect(summarizeActivity({
      state: 'working', activity: 'exec_command', activityKind: 'terminal', activityCount: 2,
    }, zhTranslator)).toBe('正在运行 2 个工具')
    expect(summarizeActivity({
      state: 'working', activity: 'exec_command', activityKind: 'terminal', activityCount: 2,
    }, enTranslator)).toBe('Running 2 tools')
  })

  it('uses call view kinds before a small exact-name fallback', () => {
    expect(summarizeActivity({
      state: 'working', activity: 'custom_tool', activityKind: 'terminal', activityCount: 1,
    }, zhTranslator)).toBe('正在执行命令')
    expect(summarizeActivity({
      state: 'working', activity: 'custom_tool', activityKind: 'diff', activityCount: 1,
    }, enTranslator)).toBe('Editing files')
    expect(summarizeActivity({
      state: 'working', activity: 'exec_command', activityCount: 1,
    }, enTranslator)).toBe('Running a command')
    expect(summarizeActivity({
      state: 'working', activity: 'apply_patch', activityCount: 1,
    }, zhTranslator)).toBe('正在修改文件')
    expect(summarizeActivity({
      state: 'working', activity: 'read_file', activityCount: 1,
    }, enTranslator)).toBe('Working on the current task')
  })

  it('truncates call view detail to 56 Unicode characters', () => {
    const result = summarizeActivity({
      state: 'working', activity: 'custom_tool', activityDetail: `Review ${'界'.repeat(60)}`,
    }, enTranslator)!
    expect(Array.from(result)).toHaveLength(56)
    expect(result.endsWith('…')).toBe(true)
  })

  it('returns undefined when no tool is active so the UI can show localized thinking text', () => {
    expect(summarizeActivity({ state: 'working' }, enTranslator)).toBeUndefined()
  })
})
