import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactElement } from 'react'

export type BubblePlacement = 'above-right' | 'above-left' | 'below-right' | 'below-left'

export interface BubbleAnchor {
  x: number
  y: number
  size: number
  viewportWidth: number
  viewportHeight: number
}

export interface BubbleSize {
  width: number
  height: number
}

export interface BubbleLayout {
  x: number
  y: number
  placement: BubblePlacement
}

export interface PetBubbleProps {
  text: string
  anchor: BubbleAnchor
  tone: 'chat' | 'activity' | 'alert'
}

const VIEWPORT_MARGIN = 14
const PET_GAP = 12
const TAIL_INSET = 24

function candidateLayout(
  anchor: BubbleAnchor,
  bubble: BubbleSize,
  placement: BubblePlacement,
): BubbleLayout {
  const above = placement.startsWith('above')
  const right = placement.endsWith('right')
  const targetX = anchor.x + anchor.size * (right ? 0.68 : 0.32)
  return {
    x: right ? targetX - TAIL_INSET : targetX - bubble.width + TAIL_INSET,
    y: above ? anchor.y - bubble.height - PET_GAP : anchor.y + anchor.size + PET_GAP,
    placement,
  }
}

function overflow(layout: BubbleLayout, bubble: BubbleSize, anchor: BubbleAnchor): number {
  const right = layout.x + bubble.width
  const bottom = layout.y + bubble.height
  return Math.max(0, VIEWPORT_MARGIN - layout.x)
    + Math.max(0, right - anchor.viewportWidth + VIEWPORT_MARGIN)
    + Math.max(0, VIEWPORT_MARGIN - layout.y)
    + Math.max(0, bottom - anchor.viewportHeight + VIEWPORT_MARGIN)
}

export function chooseBubblePlacement(anchor: BubbleAnchor, bubble: BubbleSize): BubbleLayout {
  const order: readonly BubblePlacement[] = ['above-right', 'above-left', 'below-right', 'below-left']
  const candidates = order.map(placement => candidateLayout(anchor, bubble, placement))
  const fitting = candidates.find(layout => overflow(layout, bubble, anchor) === 0)
  if (fitting !== undefined) return fitting

  const best = candidates.reduce((current, layout) => (
    overflow(layout, bubble, anchor) < overflow(current, bubble, anchor) ? layout : current
  ))
  return {
    ...best,
    x: Math.min(
      Math.max(VIEWPORT_MARGIN, best.x),
      Math.max(VIEWPORT_MARGIN, anchor.viewportWidth - bubble.width - VIEWPORT_MARGIN),
    ),
    y: Math.min(
      Math.max(VIEWPORT_MARGIN, best.y),
      Math.max(VIEWPORT_MARGIN, anchor.viewportHeight - bubble.height - VIEWPORT_MARGIN),
    ),
  }
}

function sameLayout(left: BubbleLayout | undefined, right: BubbleLayout): boolean {
  return left?.x === right.x && left.y === right.y && left.placement === right.placement
}

export function PetBubble({ text, anchor, tone }: PetBubbleProps): ReactElement {
  const ref = useRef<HTMLDivElement>(null)
  const [layout, setLayout] = useState<BubbleLayout>()
  const { x, y, size, viewportWidth, viewportHeight } = anchor

  useLayoutEffect(() => {
    const element = ref.current
    if (element === null) return
    const width = element.offsetWidth || Math.min(234, Math.max(112, text.length * 7.5 + 26))
    const height = element.offsetHeight || 40
    const next = chooseBubblePlacement({ x, y, size, viewportWidth, viewportHeight }, { width, height })
    setLayout(current => sameLayout(current, next) ? current : next)
  }, [size, text, viewportHeight, viewportWidth, x, y])

  const style: CSSProperties = layout === undefined
    ? { visibility: 'hidden' }
    : { left: layout.x - x, top: layout.y - y }

  return (
    <div
      ref={ref}
      className="dwp-bubble"
      role="status"
      aria-live="polite"
      data-placement={layout?.placement}
      data-tone={tone}
      style={style}
    ><span>{text}</span></div>
  )
}
