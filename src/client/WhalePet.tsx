import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactElement } from 'react'
import type { HostObservable, InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import type {} from '@deepseek-ai/dsh-client-ui-layout/client'
import { imageForState, WORKING_FRAMES } from './assets.ts'
import { PET_SIZES, type PetPreferencesV1, type PetRuntimeSnapshot } from './model.ts'
import { loadPreferences, savePreferences } from './preferences.ts'
import type { WhalePetKey } from './locales.ts'

export interface WhalePetInjected {
  hooks: { pet: HostObservable<PetRuntimeSnapshot> }
}

export type WhalePetProps = PropsRuntime<'shell.overlay'>
  & InjectFace<WhalePetInjected>
  & PropsLocale<'whale-pet'>

interface Bounds { width: number; height: number }
interface Point { x: number; y: number }
interface DragState {
  pointerId: number
  start: Point
  origin: Point
  current: Point
  moved: boolean
}

const MARGIN = 16
const DRAG_THRESHOLD = 4

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value))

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

function useWorkingFrame(active: boolean): number {
  const [frame, setFrame] = useState(0)
  useEffect(() => {
    setFrame(0)
    if (!active) return
    const timer = globalThis.setInterval(() => {
      setFrame(value => (value + 1) % WORKING_FRAMES.length)
    }, 600)
    return () => { globalThis.clearInterval(timer) }
  }, [active])
  return frame
}

function stateKey(state: PetRuntimeSnapshot['state']): WhalePetKey {
  return `state.${state}` as WhalePetKey
}

function effectiveSize(preferences: PetPreferencesV1, bounds: Bounds): number {
  if (preferences.collapsed) return 32
  if (bounds.width <= 0 || bounds.height <= 0) return preferences.size
  return Math.min(preferences.size, Math.max(72, Math.floor(Math.min(bounds.width, bounds.height) * 0.4)))
}

function pointFromRatio(preferences: PetPreferencesV1, bounds: Bounds, size: number): Point {
  const availableX = Math.max(0, bounds.width - size - MARGIN * 2)
  const availableY = Math.max(0, bounds.height - size - MARGIN * 2)
  return {
    x: MARGIN + availableX * preferences.position.xRatio,
    y: MARGIN + availableY * preferences.position.yRatio,
  }
}

function ratioFromPoint(point: Point, bounds: Bounds, size: number): PetPreferencesV1['position'] {
  const availableX = Math.max(0, bounds.width - size - MARGIN * 2)
  const availableY = Math.max(0, bounds.height - size - MARGIN * 2)
  return {
    xRatio: availableX === 0 ? 1 : clamp((point.x - MARGIN) / availableX, 0, 1),
    yRatio: availableY === 0 ? 1 : clamp((point.y - MARGIN) / availableY, 0, 1),
  }
}

export function WhalePet({ usePet, t }: WhalePetProps): ReactElement {
  const snapshot = usePet(value => value)
  const [preferences, setPreferences] = useState(loadPreferences)
  const [panelOpen, setPanelOpen] = useState(false)
  const [bounds, setBounds] = useState<Bounds>(() => ({ width: globalThis.innerWidth ?? 0, height: globalThis.innerHeight ?? 0 }))
  const [dragPoint, setDragPoint] = useState<Point | undefined>()
  const [elapsed, setElapsed] = useState(0)
  const rootRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<DragState | undefined>()
  const ignoreClickRef = useRef(false)
  const reducedMotion = useReducedMotion()
  const animationActive = preferences.animation && !reducedMotion
  const workingFrame = useWorkingFrame(snapshot.state === 'working' && animationActive)
  const size = effectiveSize(preferences, bounds)
  const persistedPoint = useMemo(() => pointFromRatio(preferences, bounds, size), [preferences, bounds, size])
  const point = dragPoint ?? persistedPoint

  const commitPreferences = useCallback((update: (current: PetPreferencesV1) => PetPreferencesV1): void => {
    setPreferences(current => {
      const next = update(current)
      savePreferences(next)
      return next
    })
  }, [])

  useEffect(() => {
    const element = rootRef.current
    if (element === null) return
    const update = (): void => {
      const rect = element.getBoundingClientRect()
      setBounds({ width: rect.width || globalThis.innerWidth, height: rect.height || globalThis.innerHeight })
    }
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(update)
    observer?.observe(element)
    globalThis.addEventListener('resize', update)
    update()
    return () => {
      observer?.disconnect()
      globalThis.removeEventListener('resize', update)
    }
  }, [])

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

  const image = snapshot.state === 'working'
    ? WORKING_FRAMES[workingFrame]
    : imageForState(snapshot.state)
  const stateLabel = t(stateKey(snapshot.state))
  const ariaLabel = t('pet.label', { state: stateLabel })

  const finishDrag = (event: PointerEvent<HTMLButtonElement>): void => {
    const drag = dragRef.current
    if (drag === undefined || drag.pointerId !== event.pointerId) return
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
    dragRef.current = undefined
    setDragPoint(undefined)
    if (drag.moved) {
      ignoreClickRef.current = true
      const position = ratioFromPoint(drag.current, bounds, size)
      commitPreferences(current => ({ ...current, position }))
    }
  }

  const moveByKeyboard = (dx: number, dy: number): void => {
    const next = {
      x: clamp(persistedPoint.x + dx, MARGIN, Math.max(MARGIN, bounds.width - size - MARGIN)),
      y: clamp(persistedPoint.y + dy, MARGIN, Math.max(MARGIN, bounds.height - size - MARGIN)),
    }
    commitPreferences(current => ({ ...current, position: ratioFromPoint(next, bounds, size) }))
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>): void => {
    if (event.key === 'Escape') {
      setPanelOpen(false)
      return
    }
    const step = event.shiftKey ? 10 : 2
    const movement: Record<string, Point> = {
      ArrowLeft: { x: -step, y: 0 },
      ArrowRight: { x: step, y: 0 },
      ArrowUp: { x: 0, y: -step },
      ArrowDown: { x: 0, y: step },
    }
    const delta = movement[event.key]
    if (delta === undefined) return
    event.preventDefault()
    moveByKeyboard(delta.x, delta.y)
  }

  const style: CSSProperties = { left: point.x, top: point.y, width: size, height: size }

  if (preferences.collapsed) {
    return (
      <div className="dwp-root" ref={rootRef} data-dsh-whale-pet="collapsed">
        <div className="dwp-shell" style={style} data-state={snapshot.state}>
          <button
            className="dwp-launcher"
            type="button"
            aria-label={t('restore')}
            onClick={() => { commitPreferences(current => ({ ...current, collapsed: false })) }}
          >
            <img className="dwp-image" src={imageForState('idle')} alt="" draggable={false} />
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="dwp-root" ref={rootRef} data-dsh-whale-pet="visible">
      <div
        className="dwp-shell"
        style={style}
        data-state={snapshot.state}
        data-dragging={dragRef.current !== undefined}
      >
        <button
          className="dwp-pet"
          type="button"
          aria-label={ariaLabel}
          aria-expanded={panelOpen}
          onKeyDown={handleKeyDown}
          onClick={() => {
            if (ignoreClickRef.current) {
              ignoreClickRef.current = false
              return
            }
            setPanelOpen(value => !value)
          }}
          onPointerDown={event => {
            if (event.button !== 0) return
            event.currentTarget.setPointerCapture(event.pointerId)
            dragRef.current = {
              pointerId: event.pointerId,
              start: { x: event.clientX, y: event.clientY },
              origin: persistedPoint,
              current: persistedPoint,
              moved: false,
            }
          }}
          onPointerMove={event => {
            const drag = dragRef.current
            if (drag === undefined || drag.pointerId !== event.pointerId) return
            const dx = event.clientX - drag.start.x
            const dy = event.clientY - drag.start.y
            if (Math.hypot(dx, dy) > DRAG_THRESHOLD) drag.moved = true
            if (!drag.moved) return
            drag.current = {
              x: clamp(drag.origin.x + dx, MARGIN, Math.max(MARGIN, bounds.width - size - MARGIN)),
              y: clamp(drag.origin.y + dy, MARGIN, Math.max(MARGIN, bounds.height - size - MARGIN)),
            }
            setDragPoint(drag.current)
          }}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
        >
          <img className="dwp-image" src={image} alt="" draggable={false} data-animate={animationActive} />
        </button>

        {panelOpen && (
          <section
            className="dwp-panel"
            aria-label={t('panel.title')}
            data-horizontal={preferences.position.xRatio > 0.5 ? 'right' : 'left'}
            data-vertical={preferences.position.yRatio > 0.5 ? 'above' : 'below'}
          >
            <header className="dwp-panelHeader">
              <div>
                <div className="dwp-title">{t('panel.title')}</div>
                <div className="dwp-state">{stateLabel}</div>
              </div>
              <button className="dwp-control dwp-close" type="button" aria-label={t('close')} onClick={() => { setPanelOpen(false) }}>×</button>
            </header>
            <dl className="dwp-meta">
              {snapshot.pendingKind !== undefined && (
                <><dt>{stateLabel}</dt><dd>{t(`pending.${snapshot.pendingKind}` as WhalePetKey)}</dd></>
              )}
              <dt>{t('activity.label')}</dt><dd>{snapshot.activity ?? t('activity.none')}</dd>
              {snapshot.workingSince !== undefined && (
                <><dt>{t('elapsed.label')}</dt><dd>{t('elapsed.value', { seconds: elapsed })}</dd></>
              )}
            </dl>
            <div className="dwp-section">
              <span>{t('size.label')}</span>
              <div className="dwp-sizeRow">
                {PET_SIZES.map(option => (
                  <button
                    className="dwp-size"
                    type="button"
                    key={option}
                    aria-pressed={preferences.size === option}
                    onClick={() => { commitPreferences(current => ({ ...current, size: option })) }}
                  >{option}</button>
                ))}
              </div>
            </div>
            <div className="dwp-section">
              <span>{t('animation.label')}</span>
              <button
                className="dwp-toggle"
                type="button"
                role="switch"
                aria-checked={preferences.animation}
                aria-label={t('animation.label')}
                onClick={() => { commitPreferences(current => ({ ...current, animation: !current.animation })) }}
              />
            </div>
            <div className="dwp-actions">
              <button
                className="dwp-control"
                type="button"
                onClick={() => { commitPreferences(current => ({ ...current, position: { xRatio: 1, yRatio: 1 } })) }}
              >{t('reset')}</button>
              <button
                className="dwp-control"
                type="button"
                onClick={() => {
                  setPanelOpen(false)
                  commitPreferences(current => ({ ...current, collapsed: true }))
                }}
              >{t('collapse')}</button>
            </div>
          </section>
        )}
        <span className="dwp-sr" role="status" aria-live="polite">{stateLabel}</span>
      </div>
    </div>
  )
}
