import type { Context } from '@deepseek-ai/cordis'
import type { SessionBinding, SessionListState, SessionSnapshot } from '@deepseek-ai/dsh-api-session-controller/client'
import type { SessionStatusSnapshot } from '@deepseek-ai/dsh-client-ui-session/client'
import type { SessionId } from '@deepseek-ai/dsh-session/types'

export class TestStore<T> {
  #value: T
  readonly #listeners = new Set<() => void>()

  constructor(value: T) { this.#value = value }
  getSnapshot = (): T => this.#value
  subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener)
    return () => { this.#listeners.delete(listener) }
  }
  set(value: T): void {
    this.#value = value
    for (const listener of this.#listeners) listener()
  }
  setSilently(value: T): void { this.#value = value }
  get listenerCount(): number { return this.#listeners.size }
}

export const SID_A = 'session-a' as SessionId
export const SID_B = 'session-b' as SessionId

export function sessionSnapshot(overrides: Partial<SessionSnapshot> = {}): SessionSnapshot {
  return {
    sessionId: SID_A,
    pendingSubmissions: [],
    running: false,
    subagent: null,
    removed: false,
    openState: 'open',
    openError: null,
    hasMore: false,
    historyWasPartial: false,
    loadingOlder: false,
    historyLoadStatus: 'idle',
    promptError: null,
    blank: false,
    lastAgentError: null,
    promptAttempted: false,
    awaitingFirstTurn: false,
    ...overrides,
  }
}

export function sessionList(
  current: SessionId | undefined,
  overrides: Partial<SessionListState['byId'][SessionId]> = {},
): SessionListState {
  const row = current === undefined ? undefined : {
    id: current, displayTitle: current, running: false, blank: false, updatedAt: 0,
    retainedBy: { mainView: 1 }, ...overrides,
  }
  return {
    ids: row ? [row.id] : [],
    byId: row ? { [row.id]: row } : {},
    phase: 'ready',
    projectionsBySession: {},
  }
}

export function sessionsFixture(initialSession = sessionSnapshot()) {
  const list = new TestStore(sessionList(SID_A))
  const sessionA = new TestStore(initialSession)
  const sessionB = new TestStore(sessionSnapshot({ sessionId: SID_B }))
  const bindingA = { sessionId: SID_A, session: sessionA }
  const bindingB = { sessionId: SID_B, session: sessionB }
  const status = new TestStore<SessionStatusSnapshot>(new Map())
  const chat = new TestStore<{ legacy: { runningCalls: readonly { name: string }[] } } | undefined>(undefined)
  const otherChat = new TestStore(undefined)
  const services = {
    sessions: { list, binding: (id: SessionId) => id === SID_A ? bindingA : id === SID_B ? bindingB : undefined },
    uiSession: { sessionStatus: status },
    uiConversation: {
      binding: (binding: SessionBinding) => ({
        target: (key: string) => {
          if (key !== 'chat') throw new Error('Unexpected conversation target')
          return binding.sessionId === SID_A ? chat : otherChat
        },
      }),
    },
  } as unknown as Pick<Context, 'sessions' | 'uiSession' | 'uiConversation'>
  function setPending(kind?: string): void {
    status.set(kind === undefined ? new Map() : new Map([[SID_A, {
      running: undefined, completionUnread: false,
      pendingInteraction: { key: 'request', kind, sessionId: SID_A },
    }]]))
  }
  return { services, list, sessionA, sessionB, status, setPending, chat }
}
