import type {
  ClientContext, ConversationSnapshot, SessionId, SessionListState,
} from '@deepseek-ai/dsh-client-runtime/client'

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

export function conversation(overrides: Partial<ConversationSnapshot> = {}): ConversationSnapshot {
  return {
    sessionId: SID_A,
    views: {} as ConversationSnapshot['views'],
    chat: {} as ConversationSnapshot['chat'],
    nodes: [],
    turnTimings: new Map(),
    turnEnds: new Map(),
    partial: null,
    runningCalls: [],
    pending: [],
    queue: [],
    running: false,
    subagent: null,
    composerPhase: 'active',
    removed: false,
    openState: 'open',
    openError: null,
    hasMore: false,
    loadingOlder: false,
    promptError: null,
    blank: false,
    lastAgentError: null,
    ...overrides,
  }
}

export function sessionList(
  current: SessionId | undefined = SID_A,
  overrides: Partial<SessionListState['byId'][SessionId]> = {},
): SessionListState {
  if (current === undefined) {
    return {
      ids: [], byId: {}, current: undefined, phase: 'ready', subagentsByParent: {}, jobsBySession: {}, currentAddress: undefined,
    } as SessionListState
  }
  return {
    ids: [current],
    byId: {
      [current]: {
        id: current,
        displayTitle: String(current),
        running: false,
        blank: false,
        updatedAt: 0,
        ...overrides,
      },
    },
    current,
    phase: 'ready',
    subagentsByParent: {},
    jobsBySession: {},
    currentAddress: undefined,
  } as SessionListState
}

export function sessionsFixture(initialConversation = conversation()) {
  const list = new TestStore(sessionList())
  const sessionA = new TestStore(initialConversation)
  const sessionB = new TestStore(conversation({ sessionId: SID_B }))
  const sessions = {
    list,
    binding(id: SessionId) {
      const store = id === SID_A ? sessionA : id === SID_B ? sessionB : undefined
      return store === undefined ? undefined : { session: store }
    },
  } as unknown as ClientContext['sessions']
  return { sessions, list, sessionA, sessionB }
}
