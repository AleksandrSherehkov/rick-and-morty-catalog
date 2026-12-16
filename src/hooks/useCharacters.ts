import { useCallback, useEffect, useState } from 'react'
import { fetchCharacters } from '../api/characters'
import type { Character } from '../types/character'

export type CharactersState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'success'; characters: Character[] }

export function useCharacters() {
  const [state, setState] = useState<CharactersState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    fetchCharacters(controller.signal)
      .then((characters) => {
        if (controller.signal.aborted) return
        setState({ status: 'success', characters })
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        console.error('Failed to load characters:', error)
        setState({ status: 'error' })
      })

    return () => {
      controller.abort()
    }
  }, [attempt])

  const retry = useCallback(() => {
    setState({ status: 'loading' })
    setAttempt((n) => n + 1)
  }, [])

  return { state, retry }
}
