import type { Character } from '../types/character'

const DEFAULT_API_BASE_URL = 'https://rickandmortyapi.com/api'

const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || DEFAULT_API_BASE_URL).replace(/\/+$/, '')

type RequiredCharacterFields = Pick<Character, 'id' | 'name' | 'status' | 'species' | 'image'>

/** A character from the API whose required fields are validated; other fields are still unchecked. */
type RawCharacter = RequiredCharacterFields & Record<string, unknown>

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isCharacter(value: unknown): value is RawCharacter {
  if (!isRecord(value)) return false
  return (
    typeof value.id === 'number' &&
    typeof value.name === 'string' &&
    typeof value.status === 'string' &&
    typeof value.species === 'string' &&
    typeof value.image === 'string'
  )
}

function isCharactersResponse(value: unknown): value is { results: RawCharacter[] } {
  if (!isRecord(value)) return false
  const results = value.results
  return Array.isArray(results) && results.every(isCharacter)
}

function optionalText(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const text = value.trim()
  return text === '' ? undefined : text
}

function optionalPlaceName(value: unknown): string | undefined {
  return isRecord(value) ? optionalText(value.name) : undefined
}

function optionalEpisodeCount(value: unknown): number | undefined {
  const isValid = Array.isArray(value) && value.every((episode) => optionalText(episode) !== undefined)
  return isValid ? value.length : undefined
}

// Optional fields are only needed for the details view, so invalid values are dropped instead of failing the whole catalog.
function parseCharacter(raw: RawCharacter): Character {
  return {
    id: raw.id,
    name: raw.name,
    status: raw.status,
    species: raw.species,
    image: raw.image,
    type: optionalText(raw.type),
    gender: optionalText(raw.gender),
    originName: optionalPlaceName(raw.origin),
    locationName: optionalPlaceName(raw.location),
    episodeCount: optionalEpisodeCount(raw.episode),
  }
}

const NO_RESULTS_ERROR = 'There is nothing here'

function isNoResultsBody(value: unknown): boolean {
  return typeof value === 'object' && value !== null && (value as Record<string, unknown>).error === NO_RESULTS_ERROR
}

export async function fetchCharacters(signal?: AbortSignal, name?: string): Promise<Character[]> {
  const url = name ? `${apiBaseUrl}/character?${new URLSearchParams({ name }).toString()}` : `${apiBaseUrl}/character`
  const response = await fetch(url, { signal })
  // The API responds with 404 and this exact error body when a name filter matches no characters.
  if (name && response.status === 404) {
    const body: unknown = await response.json().catch(() => null)
    if (isNoResultsBody(body)) {
      return []
    }
  }
  if (!response.ok) {
    throw new Error(`Request failed with status ${response.status}`)
  }
  const data: unknown = await response.json()
  if (!isCharactersResponse(data)) {
    throw new Error('Unexpected API response format')
  }
  return data.results.map(parseCharacter)
}
