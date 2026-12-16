import { useCallback, useEffect, useState } from 'react'
import { fetchCharacters } from '../api/characters'
import type { Character } from '../types/character'

export type CharactersState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'success'; characters: Character[] }

export function useCharacters(name = '') {
  const [state, setState] = useState<CharactersState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const [requestedName, setRequestedName] = useState(name)

  // Reset to loading during render when the name changes, so stale results are never shown.
  if (requestedName !== name) {
    setRequestedName(name)
    setState({ status: 'loading' })
  }

  useEffect(() => {
    const controller = new AbortController()

    fetchCharacters(controller.signal, name)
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
  }, [name, attempt])

  const retry = useCallback(() => {
    setState({ status: 'loading' })
    setAttempt((n) => n + 1)
  }, [])

  return { state, retry }
}
