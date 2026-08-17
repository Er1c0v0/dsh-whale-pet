import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent, type RefObject } from 'react'
import type { PetPreferencesV1 } from './model.ts'

interface Bounds { width: number; height: number }
interface Point { x: number; y: number }
interface DragState {
  pointerId: number
  start: Point
  origin: Point
  current: Point
  moved: boolean
}

export interface UsePetDragOptions {
  preferences: PetPreferencesV1
  expandedSize: number
  collapsedSize: number
  commitPreferences: (update: (current: PetPreferencesV1) => PetPreferencesV1) => void
}

export interface PetDragController {
  rootRef: RefObject<HTMLDivElement>
  bounds: Bounds
  point: Point
  size: number
  shellStyle: CSSProperties
  isDragging: boolean
  consumeSuppressedClick: () => boolean
  moveByKeyboard: (dx: number, dy: number) => void
  resetPosition: () => void
  onPointerDown: (event: PointerEvent<HTMLButtonElement>) => void
  onPointerMove: (event: PointerEvent<HTMLButtonElement>) => void
  onPointerUp: (event: PointerEvent<HTMLButtonElement>) => void
  onPointerCancel: (event: PointerEvent<HTMLButtonElement>) => void
}

const MARGIN = 16
const DRAG_THRESHOLD = 4

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value))

function effectiveSize(collapsed: boolean, bounds: Bounds, expandedSize: number, collapsedSize: number): number {
  const preferred = collapsed ? collapsedSize : expandedSize
  if (bounds.width <= 0 || bounds.height <= 0) return preferred
  return Math.min(preferred, Math.max(72, Math.floor(Math.min(bounds.width, bounds.height) - MARGIN * 2)))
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

export function usePetDrag({
  preferences,
  expandedSize,
  collapsedSize,
  commitPreferences,
}: UsePetDragOptions): PetDragController {
  const [bounds, setBounds] = useState<Bounds>(() => ({ width: globalThis.innerWidth ?? 0, height: globalThis.innerHeight ?? 0 }))
  const [dragPoint, setDragPoint] = useState<Point | undefined>()
  const [isDragging, setIsDragging] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<DragState | undefined>()
  const ignoreClickRef = useRef(false)
  const size = effectiveSize(preferences.collapsed, bounds, expandedSize, collapsedSize)
  const persistedPoint = useMemo(() => pointFromRatio(preferences, bounds, size), [preferences, bounds, size])
  const point = dragPoint ?? persistedPoint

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

  const finishDrag = useCallback((event: PointerEvent<HTMLButtonElement>): void => {
    const drag = dragRef.current
    if (drag === undefined || drag.pointerId !== event.pointerId) return
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
    dragRef.current = undefined
    setDragPoint(undefined)
    setIsDragging(false)
    if (drag.moved) {
      ignoreClickRef.current = true
      const position = ratioFromPoint(drag.current, bounds, size)
      commitPreferences(current => ({ ...current, position }))
    }
  }, [bounds, commitPreferences, size])

  const moveByKeyboard = useCallback((dx: number, dy: number): void => {
    const next = {
      x: clamp(persistedPoint.x + dx, MARGIN, Math.max(MARGIN, bounds.width - size - MARGIN)),
      y: clamp(persistedPoint.y + dy, MARGIN, Math.max(MARGIN, bounds.height - size - MARGIN)),
    }
    commitPreferences(current => ({ ...current, position: ratioFromPoint(next, bounds, size) }))
  }, [bounds, commitPreferences, persistedPoint, size])

  const onPointerDown = useCallback((event: PointerEvent<HTMLButtonElement>): void => {
    if (event.button !== 0) return
    setIsDragging(true)
    event.currentTarget.setPointerCapture(event.pointerId)
    dragRef.current = {
      pointerId: event.pointerId,
      start: { x: event.clientX, y: event.clientY },
      origin: persistedPoint,
      current: persistedPoint,
      moved: false,
    }
  }, [persistedPoint])

  const onPointerMove = useCallback((event: PointerEvent<HTMLButtonElement>): void => {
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
  }, [bounds, size])

  return {
    rootRef,
    bounds,
    point,
    size,
    shellStyle: { left: point.x, top: point.y, width: size, height: size },
    isDragging,
    consumeSuppressedClick: () => {
      if (!ignoreClickRef.current) return false
      ignoreClickRef.current = false
      return true
    },
    moveByKeyboard,
    resetPosition: () => { commitPreferences(current => ({ ...current, position: { xRatio: 1, yRatio: 1 } })) },
    onPointerDown,
    onPointerMove,
    onPointerUp: finishDrag,
    onPointerCancel: finishDrag,
  }
}
