import type { Context } from '@deepseek-ai/cordis'
import type { SessionBinding, SessionSnapshot } from '@deepseek-ai/dsh-api-session-controller/client'
import type { ChatSnapshot } from '@deepseek-ai/dsh-client-ui-chat/client'
import type {} from '@deepseek-ai/dsh-client-ui-conversation/client'
import type {} from '@deepseek-ai/dsh-client-ui-session/client'
import type { HostObservable } from '@deepseek-ai/dsh-client-ui-slots'
import type { BlockedReason, PetRuntimeSnapshot } from './model.ts'

type PetServices = Pick<Context, 'sessions' | 'uiSession' | 'uiConversation'>
type TimerHandle = ReturnType<typeof setTimeout>

export interface PetRuntimeSourceOptions {
  readyDurationMs?: number
  now?: () => number
  setTimer?: (callback: () => void, delay: number) => TimerHandle
  clearTimer?: (handle: TimerHandle) => void
}

const EMPTY_SNAPSHOT: PetRuntimeSnapshot = Object.freeze({ state: 'idle' })

function extractBlockedReason(conversation: SessionSnapshot): BlockedReason | undefined {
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
  readonly #ctx: PetServices
  readonly #readyDurationMs: number
  readonly #now: () => number
  readonly #setTimer: (callback: () => void, delay: number) => TimerHandle
  readonly #clearTimer: (handle: TimerHandle) => void
  readonly #listeners = new Set<() => void>()

  #snapshot: PetRuntimeSnapshot = EMPTY_SNAPSHOT
  readonly #stopList: () => void
  readonly #stopStatus: () => void
  #stopSession?: () => void
  #stopChat?: () => void
  #binding?: SessionBinding
  #chat?: HostObservable<ChatSnapshot | undefined>
  #previousRunning = false
  #workingSince: number | undefined
  #readyUntil = 0
  #readyTimer: TimerHandle | undefined
  #disposed = false

  constructor(ctx: PetServices, options: PetRuntimeSourceOptions = {}) {
    this.#ctx = ctx
    this.#readyDurationMs = options.readyDurationMs ?? 1600
    this.#now = options.now ?? Date.now
    this.#setTimer = options.setTimer ?? ((callback, delay) => setTimeout(callback, delay))
    this.#clearTimer = options.clearTimer ?? (handle => clearTimeout(handle))
    this.#stopList = ctx.sessions.list.subscribe(() => { this.#handleListChange() })
    this.#stopStatus = ctx.uiSession.sessionStatus.subscribe(() => { this.#recompute() })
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
    this.#stopList()
    this.#stopStatus()
    this.#stopSession?.()
    this.#stopChat?.()
    this.#clearReady()
    this.#listeners.clear()
  }

  #handleListChange(): void {
    if (this.#disposed) return
    const { sessions, uiConversation } = this.#ctx
    const main = Object.values(sessions.list.getSnapshot().byId)
      .find(row => (row.retainedBy.mainView ?? 0) > 0)
    const binding = main && sessions.binding(main.id)
    if (binding !== this.#binding) {
      this.#stopSession?.()
      this.#stopChat?.()
      this.#clearReady()
      this.#previousRunning = false
      this.#workingSince = undefined
      this.#binding = binding
      this.#chat = binding && uiConversation.binding(binding).target('chat')
      this.#stopSession = binding?.session.subscribe(() => { this.#recompute() })
      this.#stopChat = this.#chat?.subscribe(() => { this.#recompute() })
    }
    this.#recompute()
  }

  #recompute(): void {
    if (this.#disposed) return
    const conversation = this.#binding?.session.getSnapshot()
    const now = this.#now()
    let next: PetRuntimeSnapshot = EMPTY_SNAPSHOT

    if (conversation !== undefined) {
      const running = conversation.running
      const pending = this.#ctx.uiSession.sessionStatus.getSnapshot().get(conversation.sessionId)?.pendingInteraction
      const runningCalls = this.#chat?.getSnapshot()?.legacy.runningCalls ?? []
      const activity = runningCalls.at(-1)?.name
      const activityFields = activity === undefined ? {} : { activity, activityCount: runningCalls.length }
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
      } else if (pending !== undefined) {
        const kind = pending.kind
        const pendingKind = kind === 'approval' || kind === 'plan-review' || kind === 'question' ? kind : undefined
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
