import { useCallback, useEffect, useState, type KeyboardEvent, type ReactElement } from 'react'
import type { HostObservable, InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import type {} from '@deepseek-ai/dsh-client-ui-layout/client'
import {
  IDLE_AWAKE_FRAME_DURATIONS_MS, IDLE_AWAKE_FRAMES, IDLE_PILLOW_AWAKE_IMAGE,
  IDLE_PILLOW_DROWSY_IMAGE, IDLE_PILLOW_SLEEP_IMAGE, IDLE_PILLOW_STARTLE_IMAGE,
  IDLE_WAVE_FRAME_DURATIONS_MS, IDLE_WAVE_FRAMES, imageForState, LAUNCHER_IMAGE,
  READY_FRAME_DELAY_MS, READY_FRAMES,
  WORKING_FRAME_DELAY_MS, WORKING_FRAMES,
} from './assets.ts'
import { summarizeActivity } from './activity-summary.ts'
import type { PetPreferencesV1, PetRuntimeSnapshot } from './model.ts'
import { PetBubble } from './PetBubble.tsx'
import { PetPanel } from './PetPanel.tsx'
import { loadPreferences, savePreferences } from './preferences.ts'
import { useIdleBehavior } from './useIdleBehavior.ts'
import { usePetDrag } from './usePetDrag.ts'
import type { WhalePetKey } from './locales.ts'

export interface WhalePetInjected {
  hooks: { pet: HostObservable<PetRuntimeSnapshot> }
}

export type WhalePetProps = PropsRuntime<'shell.overlay'>
  & InjectFace<WhalePetInjected>
  & PropsLocale<'whale-pet'>

const WORK_BUBBLE_DURATION_MS = 3500
const PET_SIZE = 256
const LAUNCHER_SIZE = 96

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false)
  useEffect(() => {
    const query = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
    if (query === undefined) return
    const update = (): void => { setReduced(query.matches) }
    query.addEventListener('change', update)
    update()
    return () => { query.removeEventListener('change', update) }
  }, [])
  return reduced
}

function useLoopFrame(active: boolean, frameCount: number, delayMs: number): number {
  const [frame, setFrame] = useState(0)
  useEffect(() => {
    setFrame(0)
    if (!active) return
    const timer = globalThis.setInterval(() => {
      setFrame(value => (value + 1) % frameCount)
    }, delayMs)
    return () => { globalThis.clearInterval(timer) }
  }, [active, delayMs, frameCount])
  return frame
}

function useTimedLoopFrame(active: boolean, durationsMs: readonly number[]): number {
  const [frame, setFrame] = useState(0)
  useEffect(() => {
    if (!active) {
      setFrame(0)
      return
    }
    const timer = globalThis.setTimeout(() => {
      setFrame(value => (value + 1) % durationsMs.length)
    }, durationsMs[frame] ?? durationsMs[0])
    return () => { globalThis.clearTimeout(timer) }
  }, [active, durationsMs, frame])
  return frame
}

function useOneShotFrame(active: boolean, durationsMs: readonly number[]): { frame: number; playing: boolean } {
  const [frame, setFrame] = useState(0)
  const [playing, setPlaying] = useState(false)

  useEffect(() => {
    setFrame(0)
    setPlaying(active)
  }, [active])

  useEffect(() => {
    if (!playing) return
    const timer = globalThis.setTimeout(() => {
      if (frame + 1 >= durationsMs.length) {
        setFrame(0)
        setPlaying(false)
        return
      }
      setFrame(value => value + 1)
    }, durationsMs[frame] ?? durationsMs[0])
    return () => { globalThis.clearTimeout(timer) }
  }, [durationsMs, frame, playing])

  return { frame, playing }
}

function stateKey(state: PetRuntimeSnapshot['state']): WhalePetKey {
  return `state.${state}` as WhalePetKey
}

export function WhalePet({ usePet, t }: WhalePetProps): ReactElement {
  const snapshot = usePet(value => value)
  const [preferences, setPreferences] = useState(loadPreferences)
  const [panelOpen, setPanelOpen] = useState(false)
  const [idleHovered, setIdleHovered] = useState(false)
  const [idleFocused, setIdleFocused] = useState(false)
  const [workBubbleText, setWorkBubbleText] = useState<string | undefined>()
  const [elapsed, setElapsed] = useState(0)
  const reducedMotion = useReducedMotion()
  const animationActive = !reducedMotion
  const collapsed = preferences.collapsed

  const commitPreferences = useCallback((update: (current: PetPreferencesV1) => PetPreferencesV1): void => {
    setPreferences(current => {
      const next = update(current)
      savePreferences(next)
      return next
    })
  }, [])

  const drag = usePetDrag({
    preferences,
    expandedSize: PET_SIZE,
    collapsedSize: LAUNCHER_SIZE,
    commitPreferences,
  })
  const idleActive = !collapsed && snapshot.state === 'idle'
  const idleEngaged = idleActive
    && (idleHovered || idleFocused)
    && !panelOpen
    && !drag.isDragging
  const idleCanFallAsleep = idleActive
    && !idleHovered
    && !idleFocused
    && !panelOpen
    && !drag.isDragging
  const idle = useIdleBehavior({
    active: idleActive,
    canFallAsleep: idleCanFallAsleep,
    engaged: idleEngaged,
    reducedMotion,
  })
  const workingFrame = useLoopFrame(
    snapshot.state === 'working' && animationActive && !collapsed,
    WORKING_FRAMES.length,
    WORKING_FRAME_DELAY_MS,
  )
  const readyFrame = useLoopFrame(
    snapshot.state === 'ready' && animationActive && !collapsed,
    READY_FRAMES.length,
    READY_FRAME_DELAY_MS,
  )
  const idleAwakeFrame = useTimedLoopFrame(
    idleActive && idle.phase === 'awake' && animationActive,
    IDLE_AWAKE_FRAME_DURATIONS_MS,
  )
  const idleWave = useOneShotFrame(
    idleEngaged && idle.phase === 'awake' && animationActive,
    IDLE_WAVE_FRAME_DURATIONS_MS,
  )
  const activitySummary = summarizeActivity(snapshot, t)
  const blockedText = snapshot.blockedReason === undefined
    ? undefined
    : t(`blocked.${snapshot.blockedReason}` as WhalePetKey)
  const activityText = activitySummary
    ?? (snapshot.state === 'working'
      ? t('working.thinking')
      : blockedText ?? snapshot.activity ?? t('activity.none'))
  useEffect(() => {
    if (!panelOpen || snapshot.workingSince === undefined) {
      setElapsed(0)
      return
    }
    const update = (): void => { setElapsed(Math.max(0, Math.floor((Date.now() - snapshot.workingSince!) / 1000))) }
    update()
    const timer = globalThis.setInterval(update, 1000)
    return () => { globalThis.clearInterval(timer) }
  }, [panelOpen, snapshot.workingSince])

  useEffect(() => {
    setWorkBubbleText(undefined)
    if (snapshot.state !== 'working') return
    setWorkBubbleText(activityText)
    const timer = globalThis.setTimeout(() => { setWorkBubbleText(undefined) }, WORK_BUBBLE_DURATION_MS)
    return () => { globalThis.clearTimeout(timer) }
  }, [activityText, snapshot.state])

  useEffect(() => {
    if (!collapsed) return
    setPanelOpen(false)
    setIdleHovered(false)
    setIdleFocused(false)
  }, [collapsed])

  const idleImage = idle.phase === 'drowsy'
    ? IDLE_PILLOW_DROWSY_IMAGE
    : idle.phase === 'sleeping'
      ? IDLE_PILLOW_SLEEP_IMAGE
      : idle.phase === 'waking'
        ? IDLE_PILLOW_STARTLE_IMAGE
        : idleWave.playing
          ? IDLE_WAVE_FRAMES[idleWave.frame]
          : animationActive
            ? IDLE_AWAKE_FRAMES[idleAwakeFrame]
            : IDLE_PILLOW_AWAKE_IMAGE
  const image = snapshot.state === 'working'
    ? WORKING_FRAMES[workingFrame]
    : snapshot.state === 'idle'
      ? idleImage
    : snapshot.state === 'ready' && animationActive
      ? READY_FRAMES[readyFrame]
      : imageForState(snapshot.state)
  const readyFrameIndex = snapshot.state === 'ready' ? (animationActive ? readyFrame : 2) : undefined
  const stateLabel = snapshot.state === 'blocked'
    ? blockedText ?? t(stateKey(snapshot.state))
    : t(stateKey(snapshot.state))
  const ariaLabel = collapsed ? t('restore') : t('pet.label', { state: stateLabel })
  const bubbleText = snapshot.state === 'idle' && !panelOpen && !drag.isDragging
    ? idle.showWakeGreeting
      ? t('idle.wake')
      : idle.showGreeting
        ? t('idle.greeting')
        : undefined
    : snapshot.state === 'working' && !panelOpen && !drag.isDragging
      ? workBubbleText
      : snapshot.state === 'blocked' && !panelOpen && !drag.isDragging
        ? stateLabel
        : undefined
  const bubbleTone = snapshot.state === 'idle'
    ? 'chat'
    : snapshot.state === 'blocked'
      ? 'alert'
      : 'activity'

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>): void => {
    if (event.key === 'Escape') {
      setPanelOpen(false)
      return
    }
    if (collapsed) return
    const step = event.shiftKey ? 10 : 2
    const movement: Record<string, { x: number; y: number }> = {
      ArrowLeft: { x: -step, y: 0 },
      ArrowRight: { x: step, y: 0 },
      ArrowUp: { x: 0, y: -step },
      ArrowDown: { x: 0, y: step },
    }
    const delta = movement[event.key]
    if (delta === undefined) return
    event.preventDefault()
    drag.moveByKeyboard(delta.x, delta.y)
  }

  return (
    <div className="dwp-root" ref={drag.rootRef} data-dsh-whale-pet={collapsed ? 'collapsed' : 'visible'}>
      <div
        className="dwp-shell"
        style={drag.shellStyle}
        data-state={snapshot.state}
        data-collapsed={collapsed}
        data-dragging={drag.isDragging}
        data-idle-interacting={idleEngaged && animationActive}
        data-idle-waving={idleWave.playing}
        data-idle-phase={idleActive ? idle.phase : undefined}
      >
        <button
          className={collapsed ? 'dwp-launcher' : 'dwp-pet'}
          type="button"
          aria-label={ariaLabel}
          aria-expanded={collapsed ? undefined : panelOpen}
          onPointerEnter={collapsed ? undefined : () => {
            setIdleHovered(true)
            idle.wake()
          }}
          onPointerLeave={collapsed ? undefined : () => { setIdleHovered(false) }}
          onFocus={collapsed ? undefined : () => {
            setIdleFocused(true)
            idle.wake()
          }}
          onBlur={collapsed ? undefined : () => { setIdleFocused(false) }}
          onKeyDown={handleKeyDown}
          onClick={() => {
            if (collapsed) {
              commitPreferences(current => ({ ...current, collapsed: false }))
              return
            }
            if (drag.consumeSuppressedClick()) return
            setPanelOpen(value => !value)
          }}
          onPointerDown={collapsed ? undefined : event => {
            idle.wake()
            drag.onPointerDown(event)
          }}
          onPointerMove={collapsed ? undefined : drag.onPointerMove}
          onPointerUp={collapsed ? undefined : drag.onPointerUp}
          onPointerCancel={collapsed ? undefined : drag.onPointerCancel}
        >
          <span className="dwp-art dwp-petArt" aria-hidden="true" data-layer="pet">
            <span className="dwp-imageMotion">
              <img
                className="dwp-image"
                src={image}
                alt=""
                draggable={false}
                data-frame-index={readyFrameIndex}
                data-wave-frame-index={idleWave.playing ? idleWave.frame : undefined}
              />
            </span>
          </span>
          <span className="dwp-art dwp-launcherArt" aria-hidden="true" data-layer="launcher">
            <img className="dwp-image" src={LAUNCHER_IMAGE} alt="" draggable={false} data-asset="launcher" />
          </span>
        </button>

        {!collapsed && snapshot.state === 'idle' && idle.phase === 'sleeping' && (
          <span className="dwp-sleepZzz" aria-hidden="true"><span>Z</span><span>z</span><span>z</span></span>
        )}

        {!collapsed && bubbleText !== undefined && (
          <PetBubble
            text={bubbleText}
            anchor={{
              x: drag.point.x,
              y: drag.point.y,
              size: drag.size,
              viewportWidth: drag.bounds.width,
              viewportHeight: drag.bounds.height,
            }}
            tone={bubbleTone}
          />
        )}

        {!collapsed && panelOpen && (
          <PetPanel
            t={t}
            snapshot={snapshot}
            stateLabel={stateLabel}
            activityText={activityText}
            elapsed={elapsed}
            horizontal={preferences.position.xRatio > 0.5 ? 'right' : 'left'}
            vertical={preferences.position.yRatio > 0.5 ? 'above' : 'below'}
            onClose={() => { setPanelOpen(false) }}
            onReset={drag.resetPosition}
            onCollapse={() => {
              setPanelOpen(false)
              commitPreferences(current => ({ ...current, collapsed: true }))
            }}
          />
        )}
        {!collapsed && <span className="dwp-sr" role="status" aria-live="polite">{stateLabel}</span>}
      </div>
    </div>
  )
}
