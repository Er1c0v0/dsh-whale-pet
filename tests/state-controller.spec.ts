import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PetRuntimeSource } from '../src/client/runtime-source.ts'
import { SID_A, SID_B, sessionSnapshot, sessionList, sessionsFixture } from './helpers/runtime.ts'

describe('PetRuntimeSource', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-08-14T00:00:00Z'))
  })
  afterEach(() => { vi.useRealTimers() })

  it.each(['cold', 'loading'] as const)('is idle without a current session or while it is %s', (openState) => {
    const fixture = sessionsFixture()
    fixture.list.set(sessionList(undefined))
    const source = new PetRuntimeSource(fixture.services)
    expect(source.getSnapshot()).toEqual({ state: 'idle' })
    fixture.list.set(sessionList(SID_A))
    fixture.sessionA.set(sessionSnapshot({ openState }))
    expect(source.getSnapshot()).toEqual({ state: 'idle' })
    source.dispose()
  })

  it('prioritizes pending input while the current session is loading', () => {
    const fixture = sessionsFixture(sessionSnapshot({ openState: 'loading' }))
    fixture.setPending('approval')
    const source = new PetRuntimeSource(fixture.services)
    expect(source.getSnapshot()).toEqual({ state: 'needs_input', pendingKind: 'approval' })
    source.dispose()
  })

  it('prioritizes all pending interaction kinds over running', () => {
    const fixture = sessionsFixture(sessionSnapshot({ running: true }))
    fixture.chat.set({ legacy: { runningCalls: [{ name: 'exec_command' }] } })
    fixture.setPending('approval')
    const source = new PetRuntimeSource(fixture.services)
    expect(source.getSnapshot()).toEqual({
      state: 'needs_input',
      pendingKind: 'approval',
      activity: 'exec_command',
      activityCount: 1,
    })
    fixture.setPending('plan-review')
    expect(source.getSnapshot().pendingKind).toBe('plan-review')
    fixture.setPending('question')
    expect(source.getSnapshot().pendingKind).toBe('question')
    source.dispose()
  })

  it('updates activity from the chat target without inspecting arguments or message content', () => {
    const fixture = sessionsFixture(sessionSnapshot({ running: true }))
    const source = new PetRuntimeSource(fixture.services)
    const call = {
      name: 'bash',
      get args(): never { throw new Error('private tool arguments') },
      get argsRaw(): never { throw new Error('private tool arguments') },
    }
    fixture.chat.set({ legacy: { runningCalls: [{ name: 'read_file' }, call] } })
    expect(source.getSnapshot()).toEqual({
      state: 'working', activity: 'bash', activityCount: 2, workingSince: Date.now(),
    })
    fixture.list.set(sessionList(SID_B))
    expect(fixture.chat.listenerCount).toBe(0)
    expect(source.getSnapshot()).toEqual({ state: 'idle' })
    source.dispose()
  })

  it('keeps a working snapshot neutral while no tool is active', () => {
    const fixture = sessionsFixture(sessionSnapshot({ running: true }))
    const source = new PetRuntimeSource(fixture.services)
    expect(source.getSnapshot()).toMatchObject({ state: 'working' })
    expect(source.getSnapshot()).not.toHaveProperty('activity')
    source.dispose()
  })

  it('shows ready for exactly 1600ms after a normal running edge', () => {
    const fixture = sessionsFixture(sessionSnapshot({ running: true }))
    fixture.list.set(sessionList(SID_A, { running: true }))
    const source = new PetRuntimeSource(fixture.services)
    fixture.sessionA.set(sessionSnapshot({ running: false }))
    expect(source.getSnapshot()).toEqual({ state: 'ready' })
    vi.advanceTimersByTime(1599)
    expect(source.getSnapshot()).toEqual({ state: 'ready' })
    vi.advanceTimersByTime(1)
    expect(source.getSnapshot()).toEqual({ state: 'idle' })
    source.dispose()
  })

  it('keeps the ready edge when the session list publishes completion first', () => {
    const fixture = sessionsFixture(sessionSnapshot({ running: true }))
    fixture.list.set(sessionList(SID_A, { running: true }))
    const source = new PetRuntimeSource(fixture.services)
    fixture.sessionA.setSilently(sessionSnapshot({ running: false }))
    fixture.list.set(sessionList(SID_A, { running: false }))
    expect(source.getSnapshot()).toEqual({ state: 'ready' })
    expect(vi.getTimerCount()).toBe(1)
    source.dispose()
  })

  it('clears ready immediately when a pending interaction arrives', () => {
    const fixture = sessionsFixture(sessionSnapshot({ running: true }))
    const source = new PetRuntimeSource(fixture.services)
    fixture.sessionA.set(sessionSnapshot({ running: false }))
    expect(source.getSnapshot()).toEqual({ state: 'ready' })
    fixture.setPending('approval')
    expect(source.getSnapshot()).toEqual({ state: 'needs_input', pendingKind: 'approval' })
    expect(vi.getTimerCount()).toBe(0)
    fixture.setPending()
    expect(source.getSnapshot()).toEqual({ state: 'idle' })
    source.dispose()
  })

  it.each([
    ['open error', { openState: 'error' as const }, 'error'],
    ['open error payload', { openError: {} as never }, 'error'],
    ['removed session', { removed: true }, 'not-open'],
  ])('does not revive ready after entering an invalid %s state', (_label, overrides, expectedReason) => {
    const fixture = sessionsFixture(sessionSnapshot({ running: true }))
    const source = new PetRuntimeSource(fixture.services)
    fixture.sessionA.set(sessionSnapshot({ running: false }))
    expect(source.getSnapshot()).toEqual({ state: 'ready' })
    fixture.sessionA.set(sessionSnapshot(overrides))
    expect(source.getSnapshot()).toEqual({ state: 'blocked', blockedReason: expectedReason })
    expect(vi.getTimerCount()).toBe(0)
    fixture.sessionA.set(sessionSnapshot())
    expect(source.getSnapshot()).toEqual({ state: 'idle' })
    source.dispose()
  })

  it.each(['cold', 'loading'] as const)('does not revive ready while the session is %s', (openState) => {
    const fixture = sessionsFixture(sessionSnapshot({ running: true }))
    const source = new PetRuntimeSource(fixture.services)
    fixture.sessionA.set(sessionSnapshot({ openState }))
    expect(source.getSnapshot()).toEqual({ state: 'idle' })
    expect(vi.getTimerCount()).toBe(0)
    source.dispose()
  })

  it('prioritizes pending input and running over explicit errors', () => {
    const fixture = sessionsFixture(sessionSnapshot({
      openState: 'error',
      openError: {} as never,
      lastAgentError: 'boom',
    }))
    fixture.setPending('question')
    const source = new PetRuntimeSource(fixture.services)
    expect(source.getSnapshot()).toEqual({ state: 'needs_input', pendingKind: 'question' })
    fixture.setPending()
    fixture.sessionA.set(sessionSnapshot({ running: true, lastAgentError: 'boom' }))
    expect(source.getSnapshot()).toMatchObject({ state: 'working' })
    source.dispose()
  })

  it('keeps a removed session blocked even when input is pending', () => {
    const fixture = sessionsFixture(sessionSnapshot({ removed: true }))
    fixture.setPending('approval')
    const source = new PetRuntimeSource(fixture.services)
    expect(source.getSnapshot()).toEqual({ state: 'blocked', blockedReason: 'not-open' })
    source.dispose()
  })

  it('shows blocked instead of ready after an explicit failure', () => {
    const fixture = sessionsFixture(sessionSnapshot({ running: true }))
    fixture.list.set(sessionList(SID_A, { running: true }))
    const source = new PetRuntimeSource(fixture.services)
    fixture.sessionA.set(sessionSnapshot({ running: false, lastAgentError: 'boom' }))
    expect(source.getSnapshot()).toEqual({ state: 'blocked', blockedReason: 'agent-error' })
    expect(vi.getTimerCount()).toBe(0)
    source.dispose()
  })

  it('classifies prompt failures without reading their error payload', () => {
    const fixture = sessionsFixture(sessionSnapshot({
      promptError: { op: 'send', error: { message: 'private prompt failure detail' } } as never,
    }))
    const source = new PetRuntimeSource(fixture.services)
    expect(source.getSnapshot()).toEqual({ state: 'blocked', blockedReason: 'prompt-error' })
    expect(JSON.stringify(source.getSnapshot())).not.toContain('private prompt failure detail')
    source.dispose()
  })

  it('does not synthesize ready while switching sessions', () => {
    const fixture = sessionsFixture(sessionSnapshot({ running: true }))
    fixture.list.set(sessionList(SID_A, { running: true }))
    const source = new PetRuntimeSource(fixture.services)
    fixture.list.set(sessionList(SID_B, { running: false }))
    expect(source.getSnapshot()).toEqual({ state: 'idle' })
    fixture.sessionB.set(sessionSnapshot({ sessionId: SID_B, running: true }))
    expect(source.getSnapshot().state).toBe('working')
    fixture.sessionB.set(sessionSnapshot({ sessionId: SID_B, running: false }))
    expect(source.getSnapshot().state).toBe('ready')
    source.dispose()
  })

  it('clears blocked and ready states when a new run begins', () => {
    const fixture = sessionsFixture(sessionSnapshot({ lastAgentError: 'boom' }))
    const source = new PetRuntimeSource(fixture.services)
    expect(source.getSnapshot()).toEqual({ state: 'blocked', blockedReason: 'agent-error' })
    fixture.sessionA.set(sessionSnapshot({ running: true }))
    expect(source.getSnapshot().state).toBe('working')
    fixture.sessionA.set(sessionSnapshot({ running: false }))
    expect(source.getSnapshot().state).toBe('ready')
    fixture.sessionA.set(sessionSnapshot({ running: true }))
    expect(source.getSnapshot().state).toBe('working')
    expect(vi.getTimerCount()).toBe(0)
    source.dispose()
  })

  it('unsubscribes and clears timers on dispose', () => {
    const fixture = sessionsFixture(sessionSnapshot({ running: true }))
    const source = new PetRuntimeSource(fixture.services)
    fixture.sessionA.set(sessionSnapshot({ running: false }))
    expect(vi.getTimerCount()).toBe(1)
    expect(fixture.list.listenerCount).toBe(1)
    expect(fixture.sessionA.listenerCount).toBe(1)
    source.dispose()
    expect(vi.getTimerCount()).toBe(0)
    expect(fixture.list.listenerCount).toBe(0)
    expect(fixture.sessionA.listenerCount).toBe(0)
    expect(fixture.chat.listenerCount).toBe(0)
    expect(fixture.status.listenerCount).toBe(0)
  })
})
