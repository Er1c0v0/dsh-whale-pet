import { act, fireEvent, render, screen } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { useSyncExternalStore } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { WhalePetProps } from '../src/client/WhalePet.tsx'
import { WhalePet } from '../src/client/WhalePet.tsx'
import { chooseBubblePlacement } from '../src/client/PetBubble.tsx'
import { en, type WhalePetKey } from '../src/client/locales.ts'
import type { PetRuntimeSnapshot } from '../src/client/model.ts'
import { PREFERENCES_KEY } from '../src/client/preferences.ts'
import { TestStore } from './helpers/runtime.ts'

function translator(key: WhalePetKey, params: Record<string, unknown> = {}): string {
  return Object.entries(params).reduce(
    (text, [name, value]) => text.replace(`{${name}}`, String(value)),
    en[key],
  )
}

function mount(snapshot: PetRuntimeSnapshot = { state: 'idle' }) {
  const source = new TestStore(snapshot)
  const usePet = <T,>(selector: (value: PetRuntimeSnapshot) => T): T => selector(useSyncExternalStore(source.subscribe, source.getSnapshot))
  const result = render(<WhalePet {...({ usePet, t: translator } as unknown as WhalePetProps)} />)
  return { ...result, source }
}

describe('WhalePet UI', () => {
  beforeEach(() => {
    localStorage.clear()
    Object.defineProperty(globalThis, 'matchMedia', {
      configurable: true,
      value: () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }),
    })
    Object.defineProperty(HTMLElement.prototype, 'setPointerCapture', { configurable: true, value: vi.fn() })
    Object.defineProperty(HTMLElement.prototype, 'releasePointerCapture', { configurable: true, value: vi.fn() })
    Object.defineProperty(HTMLElement.prototype, 'hasPointerCapture', { configurable: true, value: () => true })
  })
  afterEach(() => { vi.useRealTimers() })

  it('opens the panel with status, reset and collapse controls only', async () => {
    const user = userEvent.setup()
    mount({
      state: 'working',
      activity: 'exec_command',
      activityDetail: 'Run all project checks',
      activityKind: 'terminal',
      activityCount: 1,
      workingSince: Date.now() - 3000,
    })
    await user.click(screen.getByRole('button', { name: /current state: Working/ }))
    expect(screen.getByRole('region', { name: 'Whale Girl' })).toBeVisible()
    expect(screen.getByText('Run all project checks')).toBeVisible()
    expect(screen.queryByRole('button', { name: '160' })).not.toBeInTheDocument()
    expect(screen.queryByRole('switch')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Reset position' })).toBeVisible()
    expect(screen.getByRole('button', { name: 'Collapse pet' })).toBeVisible()
  })

  it('uses fixed 256px and 96px sizes and can always restore after collapsing', async () => {
    const user = userEvent.setup()
    mount()
    const pet = screen.getByRole('button', { name: /current state: Idle/ })
    expect(pet.closest('.dwp-shell')).toHaveStyle({ width: '256px', height: '256px' })
    await user.click(pet)
    await user.click(screen.getByRole('button', { name: 'Collapse pet' }))
    const launcher = screen.getByRole('button', { name: 'Restore pet' })
    expect(launcher).toBeVisible()
    expect(launcher).toBe(pet)
    expect(launcher.closest('.dwp-shell')).toHaveStyle({ width: '96px', height: '96px' })
    expect(launcher.querySelector('[data-asset="launcher"]')).toHaveAttribute('src', expect.stringContaining('launcher.webp'))
    expect(launcher.querySelectorAll('img')).toHaveLength(2)
    expect(launcher.querySelectorAll('[data-layer]')).toHaveLength(2)
    expect(localStorage.getItem(PREFERENCES_KEY)).toContain('"collapsed":true')
    expect(localStorage.getItem(PREFERENCES_KEY)).not.toContain('size')
    expect(localStorage.getItem(PREFERENCES_KEY)).not.toContain('animation')
    await user.click(screen.getByRole('button', { name: 'Restore pet' }))
    const restored = screen.getByRole('button', { name: /current state: Idle/ })
    expect(restored).toBe(pet)
    expect(restored.closest('.dwp-shell')).toHaveStyle({ width: '256px', height: '256px' })
  })

  it('plays the generated ready cheer frames in order', () => {
    vi.useFakeTimers()
    const { container } = mount({ state: 'ready' })
    const image = container.querySelector('.dwp-petArt .dwp-image')!
    expect(image).toHaveAttribute('src', expect.stringContaining('ready_0.webp'))
    act(() => { vi.advanceTimersByTime(160) })
    expect(image).toHaveAttribute('src', expect.stringContaining('ready_1.webp'))
    act(() => { vi.advanceTimersByTime(160) })
    expect(image).toHaveAttribute('src', expect.stringMatching(/ready\.webp$/u))
    act(() => { vi.advanceTimersByTime(160) })
    expect(image).toHaveAttribute('src', expect.stringContaining('ready_3.webp'))
    act(() => { vi.advanceTimersByTime(160) })
    expect(image).toHaveAttribute('src', expect.stringContaining('ready_4.webp'))
  })

  it('supports keyboard movement and Escape', async () => {
    const user = userEvent.setup()
    mount()
    const pet = screen.getByRole('button', { name: /current state: Idle/ })
    await user.click(pet)
    fireEvent.keyDown(pet, { key: 'ArrowLeft', shiftKey: true })
    expect(localStorage.getItem(PREFERENCES_KEY)).toContain('"xRatio"')
    fireEvent.keyDown(pet, { key: 'Escape' })
    expect(screen.queryByRole('region', { name: 'Whale Girl' })).not.toBeInTheDocument()
  })

  it('persists a drag and does not toggle the panel on the synthetic click', () => {
    mount()
    const pet = screen.getByRole('button', { name: /current state: Idle/ })
    fireEvent.pointerDown(pet, { pointerId: 1, button: 0, clientX: 900, clientY: 700 })
    fireEvent.pointerMove(pet, { pointerId: 1, clientX: 600, clientY: 400 })
    fireEvent.pointerUp(pet, { pointerId: 1, clientX: 600, clientY: 400 })
    fireEvent.click(pet)
    expect(localStorage.getItem(PREFERENCES_KEY)).toContain('"position"')
    expect(screen.queryByRole('region', { name: 'Whale Girl' })).not.toBeInTheDocument()
  })

  it('announces needs-input subtypes', async () => {
    const user = userEvent.setup()
    mount({ state: 'needs_input', pendingKind: 'plan-review' })
    await user.click(screen.getByRole('button', { name: /Needs your input/ }))
    expect(screen.getByText('Waiting for plan review')).toBeVisible()
  })

  it('localizes parallel activity and blocked reason fallbacks', async () => {
    const user = userEvent.setup()
    const { container, source } = mount({
      state: 'working', activity: 'exec_command', activityKind: 'terminal', activityCount: 3,
    })
    expect(container.querySelector('.dwp-bubble')).toHaveTextContent('Running 3 tools')
    act(() => { source.set({ state: 'blocked', blockedReason: 'prompt-error' }) })
    expect(container.querySelector('.dwp-bubble')).toHaveTextContent('Prompt error')
    await user.click(screen.getByRole('button', { name: /current state: Prompt error/ }))
    expect(screen.getByRole('region', { name: 'Whale Girl' })).toHaveTextContent('Prompt error')
  })

  it('responds to an idle hover after 500ms and cleans up on leave', () => {
    vi.useFakeTimers()
    const { container } = mount()
    const pet = screen.getByRole('button', { name: /current state: Idle/ })
    const image = container.querySelector('.dwp-petArt .dwp-image')!
    fireEvent.pointerEnter(pet)
    expect(container.querySelector('.dwp-shell')).toHaveAttribute('data-idle-interacting', 'true')
    expect(image).toHaveAttribute('data-wave-frame-index', '0')
    expect(screen.queryByText("I'm right here!")).not.toBeInTheDocument()
    act(() => { vi.advanceTimersByTime(80) })
    expect(image).toHaveAttribute('src', expect.stringContaining('idle_pillow_wave_1.webp'))
    act(() => { vi.advanceTimersByTime(130) })
    expect(image).toHaveAttribute('src', expect.stringContaining('idle_pillow_wave_2.webp'))
    act(() => { vi.advanceTimersByTime(180) })
    expect(image).toHaveAttribute('src', expect.stringContaining('idle_pillow_wave_1.webp'))
    act(() => { vi.advanceTimersByTime(120) })
    expect(image).toHaveAttribute('src', expect.stringContaining('idle_pillow_awake.webp'))
    act(() => { vi.advanceTimersByTime(100) })
    expect(image).not.toHaveAttribute('data-wave-frame-index')
    expect(screen.getByText("I'm right here!")).toBeVisible()
    fireEvent.pointerLeave(pet)
    expect(screen.queryByText("I'm right here!")).not.toBeInTheDocument()
  })

  it('places bubbles outside the pet and falls back at viewport edges', () => {
    const bubble = { width: 210, height: 40 }
    const leftPet = { x: 16, y: 496, size: 256, viewportWidth: 1024, viewportHeight: 768 }
    const leftLayout = chooseBubblePlacement(leftPet, bubble)
    expect(leftLayout.placement).toBe('above-right')
    expect(leftLayout.y + bubble.height).toBeLessThan(leftPet.y)

    const bottomRightPet = { x: 752, y: 496, size: 256, viewportWidth: 1024, viewportHeight: 768 }
    const bottomRightLayout = chooseBubblePlacement(bottomRightPet, bubble)
    expect(bottomRightLayout.placement).toBe('above-left')
    expect(bottomRightLayout.x).toBeGreaterThanOrEqual(14)
    expect(bottomRightLayout.x + bubble.width).toBeLessThanOrEqual(1010)
    expect(bottomRightLayout.y + bubble.height).toBeLessThan(bottomRightPet.y)

    const topRightPet = { ...bottomRightPet, y: 16 }
    const topRightLayout = chooseBubblePlacement(topRightPet, bubble)
    expect(topRightLayout.placement).toBe('below-left')
    expect(topRightLayout.y).toBeGreaterThan(topRightPet.y + topRightPet.size)
  })

  it('falls asleep after 40 seconds and wakes with a startled greeting on hover', () => {
    vi.useFakeTimers()
    const { container } = mount()
    const pet = screen.getByRole('button', { name: /current state: Idle/ })
    const shell = container.querySelector('.dwp-shell')!
    const image = container.querySelector('.dwp-petArt .dwp-image')!

    expect(shell).toHaveAttribute('data-idle-phase', 'awake')
    expect(image).toHaveAttribute('src', expect.stringContaining('idle_pillow_awake.webp'))
    act(() => { vi.advanceTimersByTime(39_999) })
    expect(shell).toHaveAttribute('data-idle-phase', 'awake')
    act(() => { vi.advanceTimersByTime(1) })
    expect(shell).toHaveAttribute('data-idle-phase', 'drowsy')
    expect(image).toHaveAttribute('src', expect.stringContaining('idle_pillow_drowsy.webp'))
    act(() => { vi.advanceTimersByTime(650) })
    expect(shell).toHaveAttribute('data-idle-phase', 'sleeping')
    expect(image).toHaveAttribute('src', expect.stringContaining('idle_pillow_sleep.webp'))
    expect(container.querySelector('.dwp-sleepZzz')).toHaveTextContent('Zzz')

    fireEvent.pointerEnter(pet)
    expect(shell).toHaveAttribute('data-idle-phase', 'waking')
    expect(image).toHaveAttribute('src', expect.stringContaining('idle_pillow_startle.webp'))
    expect(container.querySelector('.dwp-sleepZzz')).not.toBeInTheDocument()
    expect(screen.getByText("Oh—you’re here!")).toBeVisible()
    act(() => { vi.advanceTimersByTime(420) })
    expect(shell).toHaveAttribute('data-idle-phase', 'awake')
  })

  it('restarts the 40-second idle timer after interaction', () => {
    vi.useFakeTimers()
    const { container } = mount()
    const pet = screen.getByRole('button', { name: /current state: Idle/ })
    const shell = container.querySelector('.dwp-shell')!
    act(() => { vi.advanceTimersByTime(30_000) })
    fireEvent.pointerEnter(pet)
    act(() => { vi.advanceTimersByTime(20_000) })
    expect(shell).toHaveAttribute('data-idle-phase', 'awake')
    fireEvent.pointerLeave(pet)
    act(() => { vi.advanceTimersByTime(39_999) })
    expect(shell).toHaveAttribute('data-idle-phase', 'awake')
    act(() => { vi.advanceTimersByTime(1) })
    expect(shell).toHaveAttribute('data-idle-phase', 'drowsy')
  })

  it('resets the idle state machine when the runtime leaves idle', () => {
    vi.useFakeTimers()
    const { container, source } = mount()
    const shell = container.querySelector('.dwp-shell')!
    act(() => { vi.advanceTimersByTime(40_000) })
    act(() => { vi.advanceTimersByTime(650) })
    expect(shell).toHaveAttribute('data-idle-phase', 'sleeping')
    act(() => { source.set({ state: 'working' }) })
    expect(shell).not.toHaveAttribute('data-idle-phase')
    act(() => { source.set({ state: 'idle' }) })
    expect(shell).toHaveAttribute('data-idle-phase', 'awake')
    expect(container.querySelector('.dwp-sleepZzz')).not.toBeInTheDocument()
  })

  it('keeps the idle greeting but disables movement for reduced motion', () => {
    vi.useFakeTimers()
    Object.defineProperty(globalThis, 'matchMedia', {
      configurable: true,
      value: () => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }),
    })
    const { container } = mount()
    fireEvent.focus(screen.getByRole('button', { name: /current state: Idle/ }))
    act(() => { vi.advanceTimersByTime(500) })
    expect(screen.getByText("I'm right here!")).toBeVisible()
    expect(container.querySelector('.dwp-shell')).toHaveAttribute('data-idle-interacting', 'false')
  })

  it('wakes sleeping reduced-motion pets without a startle transition', () => {
    vi.useFakeTimers()
    Object.defineProperty(globalThis, 'matchMedia', {
      configurable: true,
      value: () => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }),
    })
    const { container } = mount()
    const pet = screen.getByRole('button', { name: /current state: Idle/ })
    act(() => { vi.advanceTimersByTime(40_000) })
    act(() => { vi.advanceTimersByTime(650) })
    expect(container.querySelector('.dwp-shell')).toHaveAttribute('data-idle-phase', 'sleeping')
    fireEvent.pointerEnter(pet)
    expect(container.querySelector('.dwp-shell')).toHaveAttribute('data-idle-phase', 'awake')
    expect(container.querySelector('.dwp-petArt .dwp-image')).toHaveAttribute(
      'src',
      expect.stringContaining('idle_pillow_awake.webp'),
    )
  })

  it('shows each work summary for 3.5 seconds and resets when it changes', () => {
    vi.useFakeTimers()
    const { source } = mount({ state: 'working', activity: 'exec_command', activityDetail: 'Run all project checks' })
    expect(screen.getByText('Run all project checks')).toBeVisible()
    act(() => { vi.advanceTimersByTime(3000) })
    act(() => {
      source.set({ state: 'working', activity: 'apply_patch', activityDetail: 'Improve pet interface styles' })
    })
    expect(screen.getByText('Improve pet interface styles')).toBeVisible()
    act(() => { vi.advanceTimersByTime(3499) })
    expect(screen.getByText('Improve pet interface styles')).toBeVisible()
    act(() => { vi.advanceTimersByTime(1) })
    expect(screen.queryByText('Improve pet interface styles')).not.toBeInTheDocument()
  })

  it('hides the work bubble while the panel is open or the pet is dragged', () => {
    const { container } = mount({ state: 'working', activity: 'apply_patch', activityDetail: 'Improve pet interface styles' })
    const pet = screen.getByRole('button', { name: /current state: Working/ })
    expect(container.querySelector('.dwp-bubble')).toBeVisible()
    fireEvent.click(pet)
    expect(container.querySelector('.dwp-bubble')).not.toBeInTheDocument()
    fireEvent.click(pet)
    fireEvent.pointerDown(pet, { pointerId: 1, button: 0, clientX: 900, clientY: 700 })
    expect(container.querySelector('.dwp-bubble')).not.toBeInTheDocument()
    fireEvent.pointerUp(pet, { pointerId: 1, clientX: 900, clientY: 700 })
  })
})
