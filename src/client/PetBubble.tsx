import type { ReactElement } from 'react'

export interface PetBubbleProps {
  text: string
  horizontal: 'left' | 'right'
  vertical: 'above' | 'below'
  tone: 'chat' | 'activity' | 'alert'
}

export function PetBubble({ text, horizontal, vertical, tone }: PetBubbleProps): ReactElement {
  return (
    <div
      className="dwp-bubble"
      role="status"
      aria-live="polite"
      data-horizontal={horizontal}
      data-vertical={vertical}
      data-tone={tone}
    ><span>{text}</span></div>
  )
}
