import { describe, expect, it } from 'vitest'
import { getSpeciesLabel, getStatusLabel } from './labels'

describe('getStatusLabel', () => {
  it('translates known statuses', () => {
    expect(getStatusLabel('Alive')).toBe('Живий')
    expect(getStatusLabel('Dead')).toBe('Мертвий')
    expect(getStatusLabel('unknown')).toBe('Невідомо')
  })

  it('returns unknown values as is', () => {
    expect(getStatusLabel('Zombie')).toBe('Zombie')
  })
})

describe('getSpeciesLabel', () => {
  it('translates known species', () => {
    expect(getSpeciesLabel('Human')).toBe('Людина')
    expect(getSpeciesLabel('Alien')).toBe('Іншопланетянин')
    expect(getSpeciesLabel('Mythological Creature')).toBe('Міфічна істота')
  })

  it('returns unknown species as is', () => {
    expect(getSpeciesLabel('Vampire')).toBe('Vampire')
  })

  it('does not resolve inherited object keys', () => {
    expect(getSpeciesLabel('toString')).toBe('toString')
  })
})
