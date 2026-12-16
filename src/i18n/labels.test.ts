import { describe, expect, it } from 'vitest'
import { getGenderLabel, getSpeciesLabel, getStatusLabel, getUnknownAwareLabel } from './labels'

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

describe('getGenderLabel', () => {
  it('translates known genders', () => {
    expect(getGenderLabel('Male')).toBe('Чоловіча')
    expect(getGenderLabel('Female')).toBe('Жіноча')
    expect(getGenderLabel('Genderless')).toBe('Без статі')
    expect(getGenderLabel('unknown')).toBe('Невідомо')
  })

  it('returns unknown genders as is and does not resolve inherited object keys', () => {
    expect(getGenderLabel('Other')).toBe('Other')
    expect(getGenderLabel('toString')).toBe('toString')
  })
})

describe('getUnknownAwareLabel', () => {
  it('translates the unknown placeholder', () => {
    expect(getUnknownAwareLabel('unknown')).toBe('Невідомо')
  })

  it('keeps proper names as is', () => {
    expect(getUnknownAwareLabel('Earth (C-137)')).toBe('Earth (C-137)')
    expect(getUnknownAwareLabel('Unknown Planet')).toBe('Unknown Planet')
  })
})
