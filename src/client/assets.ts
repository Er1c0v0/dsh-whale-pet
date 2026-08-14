import blocked from '../../character/generated/blocked.webp'
import idle from '../../character/generated/idle.webp'
import needInput from '../../character/generated/need_input.webp'
import ready from '../../character/generated/ready.webp'
import working0 from '../../character/generated/working_0.webp'
import working1 from '../../character/generated/working_1.webp'
import working2 from '../../character/generated/working_2.webp'
import working3 from '../../character/generated/working_3.webp'
import type { PetState } from './model.ts'

export const WORKING_FRAMES = [working0, working1, working2, working3, working2, working1] as const

export function imageForState(state: Exclude<PetState, 'working'>): string {
  switch (state) {
    case 'idle': return idle
    case 'needs_input': return needInput
    case 'ready': return ready
    case 'blocked': return blocked
  }
}
