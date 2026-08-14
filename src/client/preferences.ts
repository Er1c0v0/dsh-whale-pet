import { PET_SIZES, type PetPreferencesV1, type PetSize } from './model.ts'

export const PREFERENCES_KEY = 'dsh-whale-pet/preferences/v1'

export const DEFAULT_PREFERENCES: Readonly<PetPreferencesV1> = Object.freeze({
  version: 1,
  size: 128,
  position: Object.freeze({ xRatio: 1, yRatio: 1 }),
  animation: true,
  collapsed: false,
})

const clampRatio = (value: number): number => Math.min(1, Math.max(0, value))

function isPetSize(value: unknown): value is PetSize {
  return typeof value === 'number' && (PET_SIZES as readonly number[]).includes(value)
}

export function normalizePreferences(value: unknown): PetPreferencesV1 {
  if (typeof value !== 'object' || value === null) return copyDefaults()
  const candidate = value as Partial<PetPreferencesV1>
  if (candidate.version !== 1) return copyDefaults()
  const position = typeof candidate.position === 'object' && candidate.position !== null
    ? candidate.position as { xRatio?: unknown; yRatio?: unknown }
    : {}
  return {
    version: 1,
    size: isPetSize(candidate.size) ? candidate.size : DEFAULT_PREFERENCES.size,
    position: {
      xRatio: typeof position.xRatio === 'number' && Number.isFinite(position.xRatio)
        ? clampRatio(position.xRatio)
        : DEFAULT_PREFERENCES.position.xRatio,
      yRatio: typeof position.yRatio === 'number' && Number.isFinite(position.yRatio)
        ? clampRatio(position.yRatio)
        : DEFAULT_PREFERENCES.position.yRatio,
    },
    animation: typeof candidate.animation === 'boolean' ? candidate.animation : DEFAULT_PREFERENCES.animation,
    collapsed: typeof candidate.collapsed === 'boolean' ? candidate.collapsed : DEFAULT_PREFERENCES.collapsed,
  }
}

export function loadPreferences(storage: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage): PetPreferencesV1 {
  if (storage === undefined) return copyDefaults()
  try {
    const raw = storage.getItem(PREFERENCES_KEY)
    return raw === null ? copyDefaults() : normalizePreferences(JSON.parse(raw) as unknown)
  } catch {
    return copyDefaults()
  }
}

export function savePreferences(
  preferences: PetPreferencesV1,
  storage: Pick<Storage, 'setItem'> | undefined = globalThis.localStorage,
): void {
  if (storage === undefined) return
  try {
    storage.setItem(PREFERENCES_KEY, JSON.stringify(normalizePreferences(preferences)))
  } catch {
    // Storage may be disabled or full. The in-memory preference remains valid.
  }
}

export function copyDefaults(): PetPreferencesV1 {
  return {
    ...DEFAULT_PREFERENCES,
    position: { ...DEFAULT_PREFERENCES.position },
  }
}
