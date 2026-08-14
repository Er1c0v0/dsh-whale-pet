import { describe, expect, it, vi } from 'vitest'
import { DEFAULT_PREFERENCES, PREFERENCES_KEY, loadPreferences, normalizePreferences, savePreferences } from '../src/client/preferences.ts'

describe('pet preferences', () => {
  it('falls back for invalid JSON and future versions', () => {
    expect(loadPreferences({ getItem: () => '{broken' })).toEqual(DEFAULT_PREFERENCES)
    expect(normalizePreferences({ version: 2, size: 256 })).toEqual(DEFAULT_PREFERENCES)
  })

  it('keeps valid fields and clamps normalized positions', () => {
    expect(normalizePreferences({
      version: 1,
      size: 160,
      position: { xRatio: -2, yRatio: 4 },
      animation: false,
      collapsed: true,
    })).toEqual({
      version: 1,
      size: 160,
      position: { xRatio: 0, yRatio: 1 },
      animation: false,
      collapsed: true,
    })
  })

  it('writes the versioned localStorage key and tolerates storage failures', () => {
    const setItem = vi.fn()
    savePreferences({ ...DEFAULT_PREFERENCES, position: { xRatio: 0.25, yRatio: 0.75 } }, { setItem })
    expect(setItem).toHaveBeenCalledWith(PREFERENCES_KEY, expect.stringContaining('"xRatio":0.25'))
    expect(() => savePreferences({ ...DEFAULT_PREFERENCES, position: { xRatio: 1, yRatio: 1 } }, {
      setItem: () => { throw new Error('quota') },
    })).not.toThrow()
  })
})
