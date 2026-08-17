import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PetRuntimeSource } from '../src/client/runtime-source.ts'
import { SID_A, SID_B, conversation, sessionList, sessionsFixture } from './helpers/runtime.ts'

describe('PetRuntimeSource', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-08-14T00:00:00Z'))
  })
  afterEach(() => { vi.useRealTimers() })

  it.each(['cold', 'loading'] as const)('is idle without a current session or while it is %s', (openState) => {
    const fixture = sessionsFixture()
    fixture.list.set(sessionList(undefined))
    const source = new PetRuntimeSource(fixture.sessions)
    expect(source.getSnapshot()).toEqual({ state: 'idle' })
    fixture.list.set(sessionList(SID_A))
    fixture.sessionA.set(conversation({ openState }))
    expect(source.getSnapshot()).toEqual({ state: 'idle' })
    source.dispose()
  })

  it('prioritizes pending input while the current session is loading', () => {
    const fixture = sessionsFixture(conversation({ openState: 'loading' }))
    fixture.list.set(sessionList(SID_A, { pendingInteraction: 'approval' }))
    const source = new PetRuntimeSource(fixture.sessions)
    expect(source.getSnapshot()).toEqual({ state: 'needs_input', pendingKind: 'approval' })
    source.dispose()
  })

  it('prioritizes all pending interaction kinds over running', () => {
    const fixture = sessionsFixture(conversation({
      running: true,
      runningCalls: [{ name: 'exec_command' } as never],
    }))
    fixture.list.set(sessionList(SID_A, { running: true, pendingInteraction: 'approval' }))
    const source = new PetRuntimeSource(fixture.sessions)
    expect(source.getSnapshot()).toEqual({
      state: 'needs_input',
      pendingKind: 'approval',
      activity: 'exec_command',
      activityCount: 1,
    })
    fixture.list.set(sessionList(SID_A, { running: true, pendingInteraction: 'plan-review' }))
    expect(source.getSnapshot().pendingKind).toBe('plan-review')
    fixture.list.set(sessionList(SID_A, { running: true, pendingInteraction: 'question' }))
    expect(source.getSnapshot().pendingKind).toBe('question')
    source.dispose()
  })

  it('reports activity and working start while running', () => {
    const fixture = sessionsFixture(conversation({
      running: true,
      runningCalls: [{ name: 'read_file' } as never, { name: 'exec_command' } as never],
    }))
    fixture.list.set(sessionList(SID_A, { running: true }))
    const source = new PetRuntimeSource(fixture.sessions)
    expect(source.getSnapshot()).toEqual({
      state: 'working', activity: 'exec_command', activityCount: 2, workingSince: Date.now(),
    })
    source.dispose()
  })

  it('publishes provider-neutral call view text without tool arguments or reasoning', () => {
    const fixture = sessionsFixture(conversation({
      running: true,
      runningCalls: [{
        name: 'exec_command',
        argsRaw: '{"secret":"must-not-leak"}',
        callView: { card: 'terminal', title: 'pnpm check', description: '  Run   all project checks  ' },
      } as never],
      nodes: [{ privateContent: 'private finalized content' } as never],
      partial: { reasoning: 'private model reasoning' } as never,
    }))
    const source = new PetRuntimeSource(fixture.sessions)
    expect(source.getSnapshot()).toMatchObject({
      activity: 'exec_command',
      activityDetail: 'Run all project checks',
      activityKind: 'terminal',
      activityCount: 1,
    })
    expect(JSON.stringify(source.getSnapshot())).not.toContain('must-not-leak')
    expect(JSON.stringify(source.getSnapshot())).not.toContain('private model reasoning')
    expect(JSON.stringify(source.getSnapshot())).not.toContain('private finalized content')
    source.dispose()
  })

  it('uses presentation titles and falls back to the tool name when no view exists', () => {
    const fixture = sessionsFixture(conversation({
      running: true,
      runningCalls: [{
        name: 'apply_patch',
        callView: { card: 'diff', title: `更新${'界'.repeat(60)}`, diffs: [] },
      } as never],
    }))
    const source = new PetRuntimeSource(fixture.sessions)
    expect(source.getSnapshot()).toMatchObject({
      activity: 'apply_patch',
      activityDetail: `更新${'界'.repeat(60)}`,
      activityKind: 'diff',
      activityCount: 1,
    })
    fixture.sessionA.set(conversation({
      running: true,
      runningCalls: [{
        name: 'exec_command',
        callView: { card: 'terminal', title: 'pnpm test' },
      } as never],
    }))
    expect(source.getSnapshot()).toMatchObject({
      activity: 'exec_command',
      activityDetail: 'pnpm test',
      activityKind: 'terminal',
      activityCount: 1,
    })
    fixture.sessionA.set(conversation({
      running: true,
      runningCalls: [{ name: 'read_file', callView: null } as never],
    }))
    expect(source.getSnapshot()).toMatchObject({ activity: 'read_file', activityCount: 1 })
    expect(source.getSnapshot()).not.toHaveProperty('activityDetail')
    expect(source.getSnapshot()).not.toHaveProperty('activityKind')
    source.dispose()
  })

  it('keeps a working snapshot neutral while no tool is active', () => {
    const fixture = sessionsFixture(conversation({ running: true }))
    const source = new PetRuntimeSource(fixture.sessions)
    expect(source.getSnapshot()).toMatchObject({ state: 'working' })
    expect(source.getSnapshot()).not.toHaveProperty('activity')
    source.dispose()
  })

  it('shows ready for exactly 1600ms after a normal running edge', () => {
    const fixture = sessionsFixture(conversation({ running: true }))
    fixture.list.set(sessionList(SID_A, { running: true }))
    const source = new PetRuntimeSource(fixture.sessions)
    fixture.sessionA.set(conversation({ running: false }))
    expect(source.getSnapshot()).toEqual({ state: 'ready' })
    vi.advanceTimersByTime(1599)
    expect(source.getSnapshot()).toEqual({ state: 'ready' })
    vi.advanceTimersByTime(1)
    expect(source.getSnapshot()).toEqual({ state: 'idle' })
    source.dispose()
  })

  it('keeps the ready edge when the session list publishes completion first', () => {
    const fixture = sessionsFixture(conversation({ running: true }))
    fixture.list.set(sessionList(SID_A, { running: true }))
    const source = new PetRuntimeSource(fixture.sessions)
    fixture.sessionA.setSilently(conversation({ running: false }))
    fixture.list.set(sessionList(SID_A, { running: false }))
    expect(source.getSnapshot()).toEqual({ state: 'ready' })
    expect(vi.getTimerCount()).toBe(1)
    source.dispose()
  })

  it('clears ready immediately when a pending interaction arrives', () => {
    const fixture = sessionsFixture(conversation({ running: true }))
    const source = new PetRuntimeSource(fixture.sessions)
    fixture.sessionA.set(conversation({ running: false }))
    expect(source.getSnapshot()).toEqual({ state: 'ready' })
    fixture.list.set(sessionList(SID_A, { pendingInteraction: 'approval' }))
    expect(source.getSnapshot()).toEqual({ state: 'needs_input', pendingKind: 'approval' })
    expect(vi.getTimerCount()).toBe(0)
    fixture.list.set(sessionList(SID_A))
    expect(source.getSnapshot()).toEqual({ state: 'idle' })
    source.dispose()
  })

  it.each([
    ['open error', { openState: 'error' as const }, 'error'],
    ['open error payload', { openError: {} as never }, 'error'],
    ['removed session', { removed: true }, 'not-open'],
  ])('does not revive ready after entering an invalid %s state', (_label, overrides, expectedReason) => {
    const fixture = sessionsFixture(conversation({ running: true }))
    const source = new PetRuntimeSource(fixture.sessions)
    fixture.sessionA.set(conversation({ running: false }))
    expect(source.getSnapshot()).toEqual({ state: 'ready' })
    fixture.sessionA.set(conversation(overrides))
    expect(source.getSnapshot()).toEqual({ state: 'blocked', blockedReason: expectedReason })
    expect(vi.getTimerCount()).toBe(0)
    fixture.sessionA.set(conversation())
    expect(source.getSnapshot()).toEqual({ state: 'idle' })
    source.dispose()
  })

  it.each(['cold', 'loading'] as const)('does not revive ready while the session is %s', (openState) => {
    const fixture = sessionsFixture(conversation({ running: true }))
    const source = new PetRuntimeSource(fixture.sessions)
    fixture.sessionA.set(conversation({ openState }))
    expect(source.getSnapshot()).toEqual({ state: 'idle' })
    expect(vi.getTimerCount()).toBe(0)
    source.dispose()
  })

  it('prioritizes pending input and running over explicit errors', () => {
    const fixture = sessionsFixture(conversation({
      openState: 'error',
      openError: {} as never,
      lastAgentError: 'boom',
    }))
    fixture.list.set(sessionList(SID_A, { pendingInteraction: 'question' }))
    const source = new PetRuntimeSource(fixture.sessions)
    expect(source.getSnapshot()).toEqual({ state: 'needs_input', pendingKind: 'question' })
    fixture.list.set(sessionList(SID_A))
    fixture.sessionA.set(conversation({ running: true, lastAgentError: 'boom' }))
    expect(source.getSnapshot()).toMatchObject({ state: 'working' })
    source.dispose()
  })

  it('keeps a removed session blocked even when input is pending', () => {
    const fixture = sessionsFixture(conversation({ removed: true }))
    fixture.list.set(sessionList(SID_A, { pendingInteraction: 'approval' }))
    const source = new PetRuntimeSource(fixture.sessions)
    expect(source.getSnapshot()).toEqual({ state: 'blocked', blockedReason: 'not-open' })
    source.dispose()
  })

  it('shows blocked instead of ready after an explicit failure', () => {
    const fixture = sessionsFixture(conversation({ running: true }))
    fixture.list.set(sessionList(SID_A, { running: true }))
    const source = new PetRuntimeSource(fixture.sessions)
    fixture.sessionA.set(conversation({ running: false, lastAgentError: 'boom' }))
    expect(source.getSnapshot()).toEqual({ state: 'blocked', blockedReason: 'agent-error' })
    expect(vi.getTimerCount()).toBe(0)
    source.dispose()
  })

  it('classifies prompt failures without reading their error payload', () => {
    const fixture = sessionsFixture(conversation({
      promptError: { op: 'send', error: { message: 'private prompt failure detail' } } as never,
    }))
    const source = new PetRuntimeSource(fixture.sessions)
    expect(source.getSnapshot()).toEqual({ state: 'blocked', blockedReason: 'prompt-error' })
    expect(JSON.stringify(source.getSnapshot())).not.toContain('private prompt failure detail')
    source.dispose()
  })

  it('does not synthesize ready while switching sessions', () => {
    const fixture = sessionsFixture(conversation({ running: true }))
    fixture.list.set(sessionList(SID_A, { running: true }))
    const source = new PetRuntimeSource(fixture.sessions)
    fixture.list.set(sessionList(SID_B, { running: false }))
    expect(source.getSnapshot()).toEqual({ state: 'idle' })
    fixture.sessionB.set(conversation({ sessionId: SID_B, running: true }))
    expect(source.getSnapshot().state).toBe('working')
    fixture.sessionB.set(conversation({ sessionId: SID_B, running: false }))
    expect(source.getSnapshot().state).toBe('ready')
    source.dispose()
  })

  it('clears blocked and ready states when a new run begins', () => {
    const fixture = sessionsFixture(conversation({ lastAgentError: 'boom' }))
    const source = new PetRuntimeSource(fixture.sessions)
    expect(source.getSnapshot()).toEqual({ state: 'blocked', blockedReason: 'agent-error' })
    fixture.sessionA.set(conversation({ running: true }))
    expect(source.getSnapshot().state).toBe('working')
    fixture.sessionA.set(conversation({ running: false }))
    expect(source.getSnapshot().state).toBe('ready')
    fixture.sessionA.set(conversation({ running: true }))
    expect(source.getSnapshot().state).toBe('working')
    expect(vi.getTimerCount()).toBe(0)
    source.dispose()
  })

  it('unsubscribes and clears timers on dispose', () => {
    const fixture = sessionsFixture(conversation({ running: true }))
    const source = new PetRuntimeSource(fixture.sessions)
    fixture.sessionA.set(conversation({ running: false }))
    expect(vi.getTimerCount()).toBe(1)
    expect(fixture.list.listenerCount).toBe(1)
    expect(fixture.sessionA.listenerCount).toBe(1)
    source.dispose()
    expect(vi.getTimerCount()).toBe(0)
    expect(fixture.list.listenerCount).toBe(0)
    expect(fixture.sessionA.listenerCount).toBe(0)
  })
})
