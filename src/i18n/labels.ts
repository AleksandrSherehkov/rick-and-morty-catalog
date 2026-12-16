import type { CharacterStatus } from '../types/character'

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

export function getStatusLabel(status: string): string {
  return Object.hasOwn(STATUS_LABELS, status) ? STATUS_LABELS[status] : status
}

export function getSpeciesLabel(species: string): string {
  return Object.hasOwn(SPECIES_LABELS, species) ? SPECIES_LABELS[species] : species
}
