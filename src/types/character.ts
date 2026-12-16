export type CharacterStatus = 'Alive' | 'Dead' | 'unknown'

export interface Character {
  id: number
  name: string
  /** Known values are listed in `CharacterStatus`; the API is only validated to return a string. */
  status: string
  species: string
  image: string
}

export interface CharactersResponse {
  results: Character[]
}
