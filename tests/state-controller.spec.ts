import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PetRuntimeSource } from '../src/client/runtime-source.ts'
import { SID_A, SID_B, conversation, sessionList, sessionsFixture } from './helpers/runtime.ts'

describe('PetRuntimeSource', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-08-14T00:00:00Z'))
  })
  afterEach(() => { vi.useRealTimers() })

  it('is idle without a current session or while the current session loads', () => {
    const fixture = sessionsFixture()
    fixture.list.set(sessionList(undefined))
    const source = new PetRuntimeSource(fixture.sessions)
    expect(source.getSnapshot()).toEqual({ state: 'idle' })
    fixture.list.set(sessionList(SID_A))
    fixture.sessionA.set(conversation({ openState: 'loading' }))
    expect(source.getSnapshot()).toEqual({ state: 'idle' })
    source.dispose()
  })

  it('prioritizes all pending interaction kinds over running', () => {
    const fixture = sessionsFixture(conversation({
      running: true,
      runningCalls: [{ name: 'exec_command' } as never],
    }))
    fixture.list.set(sessionList(SID_A, { running: true, pendingInteraction: 'approval' }))
    const source = new PetRuntimeSource(fixture.sessions)
    expect(source.getSnapshot()).toEqual({ state: 'needs_input', pendingKind: 'approval', activity: 'exec_command' })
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
      state: 'working', activity: 'exec_command', workingSince: Date.now(),
    })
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

  it('shows blocked instead of ready after an explicit failure', () => {
    const fixture = sessionsFixture(conversation({ running: true }))
    fixture.list.set(sessionList(SID_A, { running: true }))
    const source = new PetRuntimeSource(fixture.sessions)
    fixture.sessionA.set(conversation({ running: false, lastAgentError: 'boom' }))
    expect(source.getSnapshot()).toEqual({ state: 'blocked' })
    expect(vi.getTimerCount()).toBe(0)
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
    expect(source.getSnapshot().state).toBe('blocked')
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
