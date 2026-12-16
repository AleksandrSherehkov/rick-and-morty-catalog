import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Character } from '../types/character'
import { CharacterCard } from './CharacterCard'

function renderWithStatus(status: string) {
  const character: Character = {
    id: 1,
    name: 'Test Character',
    status,
    species: 'Human',
    image: 'https://example.com/1.jpeg',
  }
  render(<CharacterCard character={character} onSelect={() => {}} />)
  const label = screen.getByText('Статус:').nextElementSibling
  const dot = label?.querySelector('span[aria-hidden="true"]')
  return { label, dot }
}

describe('CharacterCard status indicator', () => {
  it.each([
    ['Alive', 'bg-emerald-500', 'Живий'],
    ['Dead', 'bg-red-500', 'Мертвий'],
    ['unknown', 'bg-slate-400', 'Невідомо'],
  ])('uses the expected color for %s', (status, colorClass, label) => {
    const result = renderWithStatus(status)
    expect(result.dot).toHaveClass(colorClass)
    expect(result.label).toHaveTextContent(label)
  })

  it.each(['Zombie', 'constructor', 'toString', '__proto__'])(
    'uses a neutral color and the raw value for unexpected status %s',
    (status) => {
      const result = renderWithStatus(status)
      expect(result.dot?.getAttribute('class')).toBe('inline-block h-2.5 w-2.5 rounded-full bg-slate-400')
      expect(result.label).toHaveTextContent(status)
    },
  )
})
