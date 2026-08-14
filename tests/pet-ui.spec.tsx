import { fireEvent, render, screen } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { useSyncExternalStore } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { WhalePetProps } from '../src/client/WhalePet.tsx'
import { WhalePet } from '../src/client/WhalePet.tsx'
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

  it('opens the panel and exposes status, size, animation, reset and collapse controls', async () => {
    const user = userEvent.setup()
    mount({ state: 'working', activity: 'exec_command', workingSince: Date.now() - 3000 })
    await user.click(screen.getByRole('button', { name: /current state: Working/ }))
    expect(screen.getByRole('region', { name: 'Whale Girl' })).toBeVisible()
    expect(screen.getByText('exec_command')).toBeVisible()
    expect(screen.getByRole('button', { name: '160' })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByRole('switch', { name: 'Enable animation' })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByRole('button', { name: 'Reset position' })).toBeVisible()
    expect(screen.getByRole('button', { name: 'Collapse pet' })).toBeVisible()
  })

  it('persists size and can always restore after collapsing', async () => {
    const user = userEvent.setup()
    mount()
    await user.click(screen.getByRole('button', { name: /current state: Idle/ }))
    await user.click(screen.getByRole('button', { name: '160' }))
    await user.click(screen.getByRole('button', { name: 'Collapse pet' }))
    expect(screen.getByRole('button', { name: 'Restore pet' })).toBeVisible()
    expect(localStorage.getItem(PREFERENCES_KEY)).toContain('"size":160')
    expect(localStorage.getItem(PREFERENCES_KEY)).toContain('"collapsed":true')
    await user.click(screen.getByRole('button', { name: 'Restore pet' }))
    expect(screen.getByRole('button', { name: /current state: Idle/ })).toBeVisible()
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
})
