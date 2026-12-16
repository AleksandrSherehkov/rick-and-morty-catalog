import type { CharacterGender, CharacterStatus } from '../types/character'

const STATUS_LABELS: Record<string, string> = {
  Alive: 'Живий',
  Dead: 'Мертвий',
  unknown: 'Невідомо',
} satisfies Record<CharacterStatus, string>

const SPECIES_LABELS: Record<string, string> = {
  Human: 'Людина',
  Alien: 'Іншопланетянин',
  Humanoid: 'Гуманоїд',
  Robot: 'Робот',
  Animal: 'Тварина',
  'Mythological Creature': 'Міфічна істота',
  Poopybutthole: 'Пупі-батгол',
  Cronenberg: 'Кроненберг',
  Disease: 'Хвороба',
  unknown: 'Невідомо',
}

const GENDER_LABELS: Record<string, string> = {
  Female: 'Жіноча',
  Male: 'Чоловіча',
  Genderless: 'Без статі',
  unknown: 'Невідомо',
} satisfies Record<CharacterGender, string>

const UNKNOWN_VALUE = 'unknown'
const UNKNOWN_LABEL = 'Невідомо'

export function getStatusLabel(status: string): string {
  return Object.hasOwn(STATUS_LABELS, status) ? STATUS_LABELS[status] : status
}

export function getSpeciesLabel(species: string): string {
  return Object.hasOwn(SPECIES_LABELS, species) ? SPECIES_LABELS[species] : species
}

export function getGenderLabel(gender: string): string {
  return Object.hasOwn(GENDER_LABELS, gender) ? GENDER_LABELS[gender] : gender
}

/** Translates the API's `unknown` placeholder; any other value (a proper name or subtype) is kept in the original. */
export function getUnknownAwareLabel(value: string): string {
  return value === UNKNOWN_VALUE ? UNKNOWN_LABEL : value
}
