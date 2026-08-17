import type { ReactElement } from 'react'

export interface PetBubbleProps {
  text: string
  horizontal: 'left' | 'right'
  vertical: 'above' | 'below'
}

export function PetBubble({ text, horizontal, vertical }: PetBubbleProps): ReactElement {
  return (
    <div
      className="dwp-bubble"
      role="status"
      aria-live="polite"
      data-horizontal={horizontal}
      data-vertical={vertical}
    ><span>{text}</span></div>
  )
}
