import type {
  ClientContext, ConversationSnapshot, RunningToolCall, SessionListState,
} from '@deepseek-ai/dsh-client-runtime/client'
import type { HostObservable } from '@deepseek-ai/dsh-client-ui-slots'
import type { BlockedReason, PendingKind, PetRuntimeSnapshot } from './model.ts'

type SessionsService = ClientContext['sessions']
type TimerHandle = ReturnType<typeof setTimeout>

export interface PetRuntimeSourceOptions {
  readyDurationMs?: number
  now?: () => number
  setTimer?: (callback: () => void, delay: number) => TimerHandle
  clearTimer?: (handle: TimerHandle) => void
}

const EMPTY_SNAPSHOT: PetRuntimeSnapshot = Object.freeze({ state: 'idle' })

function extractActivityDetail(call: RunningToolCall | undefined): string | undefined {
  if (call === undefined) return undefined
  const view = call.callView
  const text = view?.card === 'terminal'
    ? view.description ?? view.title
    : view?.title
  if (text === undefined) return undefined
  const normalized = text.replace(/\s+/gu, ' ').trim()
  return normalized.length === 0 ? undefined : normalized
}

function extractBlockedReason(conversation: ConversationSnapshot): BlockedReason | undefined {
  if (conversation.openState === 'error' || conversation.openError !== null) return 'error'
  if (conversation.lastAgentError !== null) return 'agent-error'
  if (conversation.promptError !== null) return 'prompt-error'
  if (conversation.removed) return 'not-open'
  return undefined
}

function snapshotsEqual(a: PetRuntimeSnapshot, b: PetRuntimeSnapshot): boolean {
  return a.state === b.state
    && a.pendingKind === b.pendingKind
    && a.activity === b.activity
    && a.activityDetail === b.activityDetail
    && a.activityKind === b.activityKind
    && a.activityCount === b.activityCount
    && a.blockedReason === b.blockedReason
    && a.workingSince === b.workingSince
}

export class PetRuntimeSource implements HostObservable<PetRuntimeSnapshot> {
  readonly #sessions: SessionsService
  readonly #readyDurationMs: number
  readonly #now: () => number
  readonly #setTimer: (callback: () => void, delay: number) => TimerHandle
  readonly #clearTimer: (handle: TimerHandle) => void
  readonly #listeners = new Set<() => void>()

  #snapshot: PetRuntimeSnapshot = EMPTY_SNAPSHOT
  #listUnsubscribe: (() => void) | undefined
  #sessionUnsubscribe: (() => void) | undefined
  #sessionSource: HostObservable<ConversationSnapshot> | undefined
  #currentId: SessionListState['current']
  #previousRunning = false
  #workingSince: number | undefined
  #readyUntil = 0
  #readyTimer: TimerHandle | undefined
  #disposed = false

  constructor(sessions: SessionsService, options: PetRuntimeSourceOptions = {}) {
    this.#sessions = sessions
    this.#readyDurationMs = options.readyDurationMs ?? 1600
    this.#now = options.now ?? Date.now
    this.#setTimer = options.setTimer ?? ((callback, delay) => setTimeout(callback, delay))
    this.#clearTimer = options.clearTimer ?? (handle => clearTimeout(handle))
    this.#listUnsubscribe = sessions.list.subscribe(() => { this.#handleListChange() })
    this.#handleListChange()
  }

  getSnapshot = (): PetRuntimeSnapshot => this.#snapshot

  subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener)
    return () => { this.#listeners.delete(listener) }
  }

  dispose(): void {
    if (this.#disposed) return
    this.#disposed = true
    this.#listUnsubscribe?.()
    this.#listUnsubscribe = undefined
    this.#sessionUnsubscribe?.()
    this.#sessionUnsubscribe = undefined
    this.#sessionSource = undefined
    this.#clearReady()
    this.#listeners.clear()
  }

  #handleListChange(): void {
    if (this.#disposed) return
    const current = this.#sessions.list.getSnapshot().current
    if (current !== this.#currentId) {
      this.#bindCurrent(current)
      return
    }
    if (current !== undefined && this.#sessionSource === undefined) {
      this.#bindCurrent(current, true)
      return
    }
    this.#recompute()
  }

  #bindCurrent(current: SessionListState['current'], force = false): void {
    if (!force && current === this.#currentId) return
    this.#sessionUnsubscribe?.()
    this.#sessionUnsubscribe = undefined
    this.#sessionSource = undefined
    this.#clearReady()
    this.#previousRunning = false
    this.#workingSince = undefined
    this.#currentId = current
    if (current !== undefined) {
      this.#sessionSource = this.#sessions.binding(current)?.session
      this.#sessionUnsubscribe = this.#sessionSource?.subscribe(() => { this.#recompute() })
    }
    this.#recompute()
  }

  #recompute(): void {
    if (this.#disposed) return
    const list = this.#sessions.list.getSnapshot()
    const summary = this.#currentId === undefined ? undefined : list.byId[this.#currentId]
    const conversation = this.#sessionSource?.getSnapshot()
    const now = this.#now()
    let next: PetRuntimeSnapshot = EMPTY_SNAPSHOT

    if (summary !== undefined && conversation !== undefined) {
      const running = conversation.running
      const pendingKind: PendingKind | undefined = summary.pendingInteraction
        ?? conversation.pending.at(0)?.kind
      const runningCalls = conversation.runningCalls
      const runningCall = runningCalls.at(-1)
      const activity = runningCall?.name
      const detail = extractActivityDetail(runningCall)
      const activityKind = runningCall?.callView?.card
      const activityCount = runningCalls.length
      const activityFields = activity === undefined
        ? {}
        : {
            activity,
            activityCount,
            ...(detail === undefined ? {} : { activityDetail: detail }),
            ...(activityKind === undefined ? {} : { activityKind }),
          }
      const blockedReason = extractBlockedReason(conversation)

      if (running) {
        if (!this.#previousRunning) this.#workingSince = now
        this.#previousRunning = true
        this.#clearReady()
      }

      if (conversation.removed) {
        next = { state: 'blocked', blockedReason: 'not-open' }
        this.#previousRunning = false
        this.#workingSince = undefined
        this.#clearReady()
      } else if (pendingKind !== undefined) {
        next = { state: 'needs_input', pendingKind, ...activityFields }
        this.#clearReady()
      } else if (running) {
        next = {
          state: 'working',
          ...activityFields,
          ...(this.#workingSince === undefined ? {} : { workingSince: this.#workingSince }),
        }
      } else if (blockedReason !== undefined) {
        next = { state: 'blocked', blockedReason }
        this.#previousRunning = false
        this.#workingSince = undefined
        this.#clearReady()
      } else if (conversation.openState === 'cold' || conversation.openState === 'loading') {
        this.#previousRunning = false
        this.#workingSince = undefined
        next = EMPTY_SNAPSHOT
        this.#clearReady()
      } else if (this.#previousRunning) {
        this.#previousRunning = false
        this.#workingSince = undefined
        this.#readyUntil = now + this.#readyDurationMs
        this.#scheduleReadyExpiry()
        next = { state: 'ready' }
      } else if (this.#readyUntil > now) {
        next = { state: 'ready' }
      } else {
        this.#previousRunning = false
        this.#workingSince = undefined
        next = EMPTY_SNAPSHOT
        this.#clearReady()
      }
    } else {
      this.#previousRunning = false
      this.#workingSince = undefined
      this.#clearReady()
    }
    this.#publish(next)
  }

  #scheduleReadyExpiry(): void {
    this.#clearReadyTimer()
    const delay = Math.max(0, this.#readyUntil - this.#now())
    this.#readyTimer = this.#setTimer(() => {
      this.#readyTimer = undefined
      this.#readyUntil = 0
      this.#recompute()
    }, delay)
  }

  #clearReadyTimer(): void {
    if (this.#readyTimer === undefined) return
    this.#clearTimer(this.#readyTimer)
    this.#readyTimer = undefined
  }

  #clearReady(): void {
    this.#readyUntil = 0
    this.#clearReadyTimer()
  }

  #publish(next: PetRuntimeSnapshot): void {
    if (snapshotsEqual(this.#snapshot, next)) return
    this.#snapshot = next
    for (const listener of this.#listeners) listener()
  }
}
