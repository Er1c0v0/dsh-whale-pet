export type PetState = 'idle' | 'working' | 'needs_input' | 'ready' | 'blocked'

export type PendingKind = 'approval' | 'plan-review' | 'question'

export type ActivityKind = 'terminal' | 'diff' | 'generic'

export type BlockedReason = 'error' | 'agent-error' | 'prompt-error' | 'not-open'

export interface PetRuntimeSnapshot {
  state: PetState
  pendingKind?: PendingKind
  activity?: string
  activityDetail?: string
  activityKind?: ActivityKind
  activityCount?: number
  blockedReason?: BlockedReason
  workingSince?: number
}

export interface PetPreferencesV1 {
  version: 1
  position: { xRatio: number; yRatio: number }
  collapsed: boolean
}
