import blocked from '../../character/generated/blocked.webp'
import idlePillowAwake from '../../character/generated/idle_pillow_awake.webp'
import idlePillowBlink from '../../character/generated/idle_pillow_blink.webp'
import idlePillowDrowsy from '../../character/generated/idle_pillow_drowsy.webp'
import idlePillowSleep from '../../character/generated/idle_pillow_sleep.webp'
import idlePillowStartle from '../../character/generated/idle_pillow_startle.webp'
import idlePillowWave1 from '../../character/generated/idle_pillow_wave_1.webp'
import idlePillowWave2 from '../../character/generated/idle_pillow_wave_2.webp'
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
import idleAnimation from './idle-animation.json' with { type: 'json' }
import type { PetState } from './model.ts'

export const LAUNCHER_IMAGE = launcher
const idleImages = {
  idle_pillow_awake: idlePillowAwake,
  idle_pillow_blink: idlePillowBlink,
  idle_pillow_drowsy: idlePillowDrowsy,
  idle_pillow_sleep: idlePillowSleep,
  idle_pillow_startle: idlePillowStartle,
  idle_pillow_wave_1: idlePillowWave1,
  idle_pillow_wave_2: idlePillowWave2,
} as const

type IdleImageName = keyof typeof idleImages

function imageForIdleName(name: string): string {
  const image = idleImages[name as IdleImageName]
  if (image === undefined) throw new Error(`Unknown idle image: ${name}`)
  return image
}

export const IDLE_PILLOW_AWAKE_IMAGE = imageForIdleName(idleAnimation.phases.awake)
export const IDLE_PILLOW_DROWSY_IMAGE = imageForIdleName(idleAnimation.phases.drowsy)
export const IDLE_PILLOW_SLEEP_IMAGE = imageForIdleName(idleAnimation.phases.sleeping)
export const IDLE_PILLOW_STARTLE_IMAGE = imageForIdleName(idleAnimation.phases.waking)
export const IDLE_AWAKE_FRAMES = idleAnimation.awake.frames.map(imageForIdleName)
export const IDLE_AWAKE_FRAME_DURATIONS_MS = idleAnimation.awake.durationsMs
export const IDLE_WAVE_FRAMES = idleAnimation.wave.frames.map(imageForIdleName)
export const IDLE_WAVE_FRAME_DURATIONS_MS = idleAnimation.wave.durationsMs
export const IDLE_TIMING = idleAnimation.timing
export const WORKING_FRAME_DELAY_MS = 220
export const WORKING_FRAMES = [
  working0, working01, working1, working12, working2, working23,
  working3, working23, working2, working12, working1, working01,
] as const
export const READY_FRAME_DELAY_MS = 160
export const READY_FRAMES = [ready0, ready1, ready2, ready3, ready4] as const

export function imageForState(state: Exclude<PetState, 'working'>): string {
  switch (state) {
    case 'idle': return idlePillowAwake
    case 'needs_input': return needInput
    case 'ready': return ready2
    case 'blocked': return blocked
  }
}
