import { useCallback, useEffect, useReducer } from 'react'
import { IDLE_TIMING } from './assets.ts'

export type IdlePhase = 'awake' | 'drowsy' | 'sleeping' | 'waking'

type IdleGreeting = 'none' | 'idle' | 'wake'

interface IdleBehaviorState {
  phase: IdlePhase
  greeting: IdleGreeting
}

type IdleBehaviorAction =
  | { type: 'reset' }
  | { type: 'begin-drowsing' }
  | { type: 'fall-asleep' }
  | { type: 'wake'; reducedMotion: boolean }
  | { type: 'finish-waking' }
  | { type: 'show-idle-greeting' }
  | { type: 'hide-idle-greeting' }
  | { type: 'hide-wake-greeting' }

interface UseIdleBehaviorOptions {
  active: boolean
  canFallAsleep: boolean
  engaged: boolean
  reducedMotion: boolean
}

interface UseIdleBehaviorResult {
  phase: IdlePhase
  showGreeting: boolean
  showWakeGreeting: boolean
  wake: () => void
}

const INITIAL_IDLE_BEHAVIOR: IdleBehaviorState = { phase: 'awake', greeting: 'none' }

function idleBehaviorReducer(state: IdleBehaviorState, action: IdleBehaviorAction): IdleBehaviorState {
  switch (action.type) {
    case 'reset':
      return state.phase === 'awake' && state.greeting === 'none' ? state : INITIAL_IDLE_BEHAVIOR
    case 'begin-drowsing':
      return state.phase === 'awake' ? { ...state, phase: 'drowsy' } : state
    case 'fall-asleep':
      return state.phase === 'drowsy' ? { ...state, phase: 'sleeping' } : state
    case 'wake':
      if (state.phase !== 'drowsy' && state.phase !== 'sleeping') return state
      return { phase: action.reducedMotion ? 'awake' : 'waking', greeting: 'wake' }
    case 'finish-waking':
      return state.phase === 'waking' ? { ...state, phase: 'awake' } : state
    case 'show-idle-greeting':
      return state.phase === 'awake' && state.greeting === 'none'
        ? { ...state, greeting: 'idle' }
        : state
    case 'hide-idle-greeting':
      return state.greeting === 'idle' ? { ...state, greeting: 'none' } : state
    case 'hide-wake-greeting':
      return state.greeting === 'wake' ? { ...state, greeting: 'none' } : state
  }
}

export function useIdleBehavior({
  active,
  canFallAsleep,
  engaged,
  reducedMotion,
}: UseIdleBehaviorOptions): UseIdleBehaviorResult {
  const [state, dispatch] = useReducer(idleBehaviorReducer, INITIAL_IDLE_BEHAVIOR)

  const wake = useCallback((): void => {
    if (!active) return
    dispatch({ type: 'wake', reducedMotion })
  }, [active, reducedMotion])

  useEffect(() => {
    if (!active) {
      dispatch({ type: 'reset' })
      return
    }
    if (state.phase === 'awake') {
      if (!canFallAsleep) return
      const timer = globalThis.setTimeout(() => {
        dispatch({ type: 'begin-drowsing' })
      }, IDLE_TIMING.sleepDelayMs)
      return () => { globalThis.clearTimeout(timer) }
    }
    if (state.phase === 'drowsy') {
      if (!canFallAsleep) {
        dispatch({ type: 'wake', reducedMotion })
        return
      }
      const timer = globalThis.setTimeout(() => {
        dispatch({ type: 'fall-asleep' })
      }, IDLE_TIMING.drowsyDurationMs)
      return () => { globalThis.clearTimeout(timer) }
    }
    if (state.phase === 'waking') {
      const timer = globalThis.setTimeout(() => {
        dispatch({ type: 'finish-waking' })
      }, IDLE_TIMING.wakeDurationMs)
      return () => { globalThis.clearTimeout(timer) }
    }
  }, [active, canFallAsleep, reducedMotion, state.phase])

  useEffect(() => {
    if (!active || !engaged || state.phase !== 'awake' || state.greeting === 'wake') {
      dispatch({ type: 'hide-idle-greeting' })
      return
    }
    const timer = globalThis.setTimeout(() => {
      dispatch({ type: 'show-idle-greeting' })
    }, IDLE_TIMING.greetingDelayMs)
    return () => { globalThis.clearTimeout(timer) }
  }, [active, engaged, state.greeting, state.phase])

  useEffect(() => {
    if (state.greeting !== 'wake') return
    const timer = globalThis.setTimeout(() => {
      dispatch({ type: 'hide-wake-greeting' })
    }, IDLE_TIMING.wakeBubbleDurationMs)
    return () => { globalThis.clearTimeout(timer) }
  }, [state.greeting])

  return {
    phase: state.phase,
    showGreeting: state.greeting === 'idle',
    showWakeGreeting: state.greeting === 'wake',
    wake,
  }
}
