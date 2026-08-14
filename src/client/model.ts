export type PetState = 'idle' | 'working' | 'needs_input' | 'ready' | 'blocked'

export type PendingKind = 'approval' | 'plan-review' | 'question'

export interface PetRuntimeSnapshot {
  state: PetState
  pendingKind?: PendingKind
  activity?: string
  workingSince?: number
}

export const PET_SIZES = [96, 128, 160, 256] as const
export type PetSize = (typeof PET_SIZES)[number]

export interface PetPreferencesV1 {
  version: 1
  size: PetSize
  position: { xRatio: number; yRatio: number }
  animation: boolean
  collapsed: boolean
}
