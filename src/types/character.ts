export type CharacterStatus = 'Alive' | 'Dead' | 'unknown'

export type CharacterGender = 'Female' | 'Male' | 'Genderless' | 'unknown'

export interface Character {
  id: number
  name: string
  /** Known values are listed in `CharacterStatus`; the API is only validated to return a string. */
  status: string
  species: string
  image: string
  /** Optional fields are normalized at the API boundary: absent, invalid or blank values become `undefined`. */
  type?: string
  /** Known values are listed in `CharacterGender`. */
  gender?: string
  originName?: string
  locationName?: string
  episodeCount?: number
}
