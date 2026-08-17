import { useCallback, useEffect, useState, type KeyboardEvent, type ReactElement } from 'react'
import type { HostObservable, InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import type {} from '@deepseek-ai/dsh-client-ui-layout/client'
import {
  imageForState, LAUNCHER_IMAGE, READY_FRAME_DELAY_MS, READY_FRAMES,
  WORKING_FRAME_DELAY_MS, WORKING_FRAMES,
} from './assets.ts'
import { summarizeActivity } from './activity-summary.ts'
import type { PetPreferencesV1, PetRuntimeSnapshot } from './model.ts'
import { PetBubble } from './PetBubble.tsx'
import { PetPanel } from './PetPanel.tsx'
import { loadPreferences, savePreferences } from './preferences.ts'
import { usePetDrag } from './usePetDrag.ts'
import type { WhalePetKey } from './locales.ts'

export interface WhalePetInjected {
  hooks: { pet: HostObservable<PetRuntimeSnapshot> }
}

export type WhalePetProps = PropsRuntime<'shell.overlay'>
  & InjectFace<WhalePetInjected>
  & PropsLocale<'whale-pet'>

const IDLE_GREETING_DELAY_MS = 500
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

function stateKey(state: PetRuntimeSnapshot['state']): WhalePetKey {
  return `state.${state}` as WhalePetKey
}

export function WhalePet({ usePet, t }: WhalePetProps): ReactElement {
  const snapshot = usePet(value => value)
  const [preferences, setPreferences] = useState(loadPreferences)
  const [panelOpen, setPanelOpen] = useState(false)
  const [idleHovered, setIdleHovered] = useState(false)
  const [idleFocused, setIdleFocused] = useState(false)
  const [showIdleGreeting, setShowIdleGreeting] = useState(false)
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
  const activitySummary = summarizeActivity(snapshot, t)
  const blockedText = snapshot.blockedReason === undefined
    ? undefined
    : t(`blocked.${snapshot.blockedReason}` as WhalePetKey)
  const activityText = activitySummary
    ?? (snapshot.state === 'working'
      ? t('working.thinking')
      : blockedText ?? snapshot.activity ?? t('activity.none'))
  const bubbleHorizontal = drag.point.x + drag.size / 2 > drag.bounds.width / 2 ? 'right' : 'left'
  const bubbleVertical = drag.point.y + drag.size / 2 > drag.bounds.height / 2 ? 'above' : 'below'
  const idleEngaged = !collapsed
    && snapshot.state === 'idle'
    && (idleHovered || idleFocused)
    && !panelOpen
    && !drag.isDragging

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
    setShowIdleGreeting(false)
    if (!idleEngaged) return
    const timer = globalThis.setTimeout(() => { setShowIdleGreeting(true) }, IDLE_GREETING_DELAY_MS)
    return () => { globalThis.clearTimeout(timer) }
  }, [idleEngaged])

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
    setShowIdleGreeting(false)
  }, [collapsed])

  const image = snapshot.state === 'working'
    ? WORKING_FRAMES[workingFrame]
    : snapshot.state === 'ready' && animationActive
      ? READY_FRAMES[readyFrame]
      : imageForState(snapshot.state)
  const readyFrameIndex = snapshot.state === 'ready' ? (animationActive ? readyFrame : 2) : undefined
  const stateLabel = snapshot.state === 'blocked'
    ? blockedText ?? t(stateKey(snapshot.state))
    : t(stateKey(snapshot.state))
  const ariaLabel = collapsed ? t('restore') : t('pet.label', { state: stateLabel })
  const bubbleText = snapshot.state === 'idle' && showIdleGreeting
    ? t('idle.greeting')
    : snapshot.state === 'working' && !panelOpen && !drag.isDragging
      ? workBubbleText
      : snapshot.state === 'blocked' && !panelOpen && !drag.isDragging
        ? stateLabel
        : undefined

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
      >
        <button
          className={collapsed ? 'dwp-launcher' : 'dwp-pet'}
          type="button"
          aria-label={ariaLabel}
          aria-expanded={collapsed ? undefined : panelOpen}
          onPointerEnter={collapsed ? undefined : () => { setIdleHovered(true) }}
          onPointerLeave={collapsed ? undefined : () => { setIdleHovered(false) }}
          onFocus={collapsed ? undefined : () => { setIdleFocused(true) }}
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
          onPointerDown={collapsed ? undefined : drag.onPointerDown}
          onPointerMove={collapsed ? undefined : drag.onPointerMove}
          onPointerUp={collapsed ? undefined : drag.onPointerUp}
          onPointerCancel={collapsed ? undefined : drag.onPointerCancel}
        >
          <span className="dwp-art dwp-petArt" aria-hidden="true" data-layer="pet">
            <img
              className="dwp-image"
              src={image}
              alt=""
              draggable={false}
              data-frame-index={readyFrameIndex}
            />
          </span>
          <span className="dwp-art dwp-launcherArt" aria-hidden="true" data-layer="launcher">
            <img className="dwp-image" src={LAUNCHER_IMAGE} alt="" draggable={false} data-asset="launcher" />
          </span>
        </button>

        {!collapsed && bubbleText !== undefined && (
          <PetBubble text={bubbleText} horizontal={bubbleHorizontal} vertical={bubbleVertical} />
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
