import type {
  ClientContext, ConversationSnapshot, SessionListState,
} from '@deepseek-ai/dsh-client-runtime/client'
import type { HostObservable } from '@deepseek-ai/dsh-client-ui-slots'
import type { PendingKind, PetRuntimeSnapshot } from './model.ts'

type SessionsService = ClientContext['sessions']
type TimerHandle = ReturnType<typeof setTimeout>

export interface PetRuntimeSourceOptions {
  readyDurationMs?: number
  now?: () => number
  setTimer?: (callback: () => void, delay: number) => TimerHandle
  clearTimer?: (handle: TimerHandle) => void
}

const EMPTY_SNAPSHOT: PetRuntimeSnapshot = Object.freeze({ state: 'idle' })

function snapshotsEqual(a: PetRuntimeSnapshot, b: PetRuntimeSnapshot): boolean {
  return a.state === b.state
    && a.pendingKind === b.pendingKind
    && a.activity === b.activity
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
    this.#clearReadyTimer()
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
    this.#recompute(false)
  }

  #bindCurrent(current: SessionListState['current'], force = false): void {
    if (!force && current === this.#currentId) return
    this.#sessionUnsubscribe?.()
    this.#sessionUnsubscribe = undefined
    this.#sessionSource = undefined
    this.#clearReadyTimer()
    this.#readyUntil = 0
    this.#previousRunning = false
    this.#workingSince = undefined
    this.#currentId = current
    if (current !== undefined) {
      this.#sessionSource = this.#sessions.binding(current)?.session
      this.#sessionUnsubscribe = this.#sessionSource?.subscribe(() => { this.#recompute(true) })
    }
    this.#recompute(false)
  }

  #recompute(allowReadyEdge: boolean): void {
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
      const explicitError = conversation.openState === 'error'
        || conversation.lastAgentError !== null
        || conversation.promptError !== null
      const activity = conversation.runningCalls.at(-1)?.name

      if (running) {
        if (!this.#previousRunning) this.#workingSince = now
        this.#previousRunning = true
        this.#readyUntil = 0
        this.#clearReadyTimer()
      }

      if (conversation.openState === 'error') {
        next = { state: 'blocked' }
        this.#previousRunning = false
        this.#workingSince = undefined
      } else if (conversation.openState !== 'open' || conversation.removed) {
        next = EMPTY_SNAPSHOT
        this.#previousRunning = false
        this.#workingSince = undefined
      } else if (pendingKind !== undefined) {
        next = { state: 'needs_input', pendingKind, ...(activity === undefined ? {} : { activity }) }
      } else if (running) {
        next = {
          state: 'working',
          ...(activity === undefined ? {} : { activity }),
          ...(this.#workingSince === undefined ? {} : { workingSince: this.#workingSince }),
        }
      } else if (explicitError) {
        next = { state: 'blocked' }
        this.#previousRunning = false
        this.#workingSince = undefined
        this.#readyUntil = 0
        this.#clearReadyTimer()
      } else if (allowReadyEdge && this.#previousRunning) {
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
      }
    } else {
      this.#previousRunning = false
      this.#workingSince = undefined
      this.#readyUntil = 0
      this.#clearReadyTimer()
    }
    this.#publish(next)
  }

  #scheduleReadyExpiry(): void {
    this.#clearReadyTimer()
    const delay = Math.max(0, this.#readyUntil - this.#now())
    this.#readyTimer = this.#setTimer(() => {
      this.#readyTimer = undefined
      this.#readyUntil = 0
      this.#recompute(false)
    }, delay)
  }

  #clearReadyTimer(): void {
    if (this.#readyTimer === undefined) return
    this.#clearTimer(this.#readyTimer)
    this.#readyTimer = undefined
  }

  #publish(next: PetRuntimeSnapshot): void {
    if (snapshotsEqual(this.#snapshot, next)) return
    this.#snapshot = next
    for (const listener of this.#listeners) listener()
  }
}
