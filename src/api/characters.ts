import type { Character, CharactersResponse } from '../types/character'

const DEFAULT_API_BASE_URL = 'https://rickandmortyapi.com/api'

const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || DEFAULT_API_BASE_URL).replace(/\/+$/, '')

function isCharacter(value: unknown): value is Character {
  if (typeof value !== 'object' || value === null) return false
  const c = value as Record<string, unknown>
  return (
    typeof c.id === 'number' &&
    typeof c.name === 'string' &&
    typeof c.status === 'string' &&
    typeof c.species === 'string' &&
    typeof c.image === 'string'
  )
}

function isCharactersResponse(value: unknown): value is CharactersResponse {
  if (typeof value !== 'object' || value === null) return false
  const results = (value as Record<string, unknown>).results
  return Array.isArray(results) && results.every(isCharacter)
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
  return data.results
}
