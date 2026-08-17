import blocked from '../../character/generated/blocked.webp'
import idle from '../../character/generated/idle.webp'
import launcher from '../../character/generated/launcher.webp'
import needInput from '../../character/generated/need_input.webp'
import ready0 from '../../character/generated/ready_0.webp'
import ready1 from '../../character/generated/ready_1.webp'
import ready2 from '../../character/generated/ready.webp'
import ready3 from '../../character/generated/ready_3.webp'
import ready4 from '../../character/generated/ready_4.webp'
import working0 from '../../character/generated/working_0.webp'
import working01 from '../../character/generated/working_0_1.webp'
import working1 from '../../character/generated/working_1.webp'
import working12 from '../../character/generated/working_1_2.webp'
import working2 from '../../character/generated/working_2.webp'
import working23 from '../../character/generated/working_2_3.webp'
import working3 from '../../character/generated/working_3.webp'
import type { PetState } from './model.ts'

export const LAUNCHER_IMAGE = launcher
export const WORKING_FRAME_DELAY_MS = 220
export const WORKING_FRAMES = [
  working0, working01, working1, working12, working2, working23,
  working3, working23, working2, working12, working1, working01,
] as const
export const READY_FRAME_DELAY_MS = 160
export const READY_FRAMES = [ready0, ready1, ready2, ready3, ready4] as const

export function imageForState(state: Exclude<PetState, 'working'>): string {
  switch (state) {
    case 'idle': return idle
    case 'needs_input': return needInput
    case 'ready': return ready2
    case 'blocked': return blocked
  }
}
