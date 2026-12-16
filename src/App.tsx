import { useRef, useState } from 'react'
import { CharacterCard } from './components/CharacterCard'
import { CharacterDetailsModal } from './components/CharacterDetailsModal'
import { ErrorMessage } from './components/ErrorMessage'
import { Loader } from './components/Loader'
import { SearchInput } from './components/SearchInput'
import { ThemeToggle } from './components/ThemeToggle'
import { useCharacters } from './hooks/useCharacters'
import { useDebouncedValue } from './hooks/useDebouncedValue'
import { useTheme } from './hooks/useTheme'
import type { Character } from './types/character'

const SEARCH_DEBOUNCE_MS = 300

function App() {
  const [searchInput, setSearchInput] = useState('')
  const query = useDebouncedValue(searchInput, SEARCH_DEBOUNCE_MS).trim()
  const { state, retry } = useCharacters(query)
  const { theme, toggleTheme } = useTheme()
  const isEmpty = state.status === 'success' && state.characters.length === 0
  const [selectedCharacter, setSelectedCharacter] = useState<Character | null>(null)
  const detailsTriggerRef = useRef<HTMLButtonElement | null>(null)
  const mainRef = useRef<HTMLElement>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)

  function openDetails(character: Character, trigger: HTMLButtonElement) {
    detailsTriggerRef.current = trigger
    setSelectedCharacter(character)
  }

  // Search results may be replaced while the dialog is open (a debounced query fires), so fall back from the original
  // card button to the re-rendered card of the same character, and then to the search field.
  function getFocusTargetAfterClose(characterId: number): HTMLElement | null {
    const trigger = detailsTriggerRef.current
    if (trigger?.isConnected) return trigger
    const sameCharacterCard = mainRef.current?.querySelector<HTMLButtonElement>(
      `button[data-character-id="${characterId}"]`,
    )
    return sameCharacterCard ?? searchInputRef.current
  }

  function closeDetails() {
    // Restore focus explicitly: not every browser focuses a button on click, and the card may be gone by now.
    if (selectedCharacter) getFocusTargetAfterClose(selectedCharacter.id)?.focus({ preventScroll: true })
    detailsTriggerRef.current = null
    setSelectedCharacter(null)
  }

  return (
    <div className="min-h-screen text-slate-900 dark:text-slate-100">
      <main ref={mainRef} className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-4 flex justify-end">
          <ThemeToggle theme={theme} onToggle={toggleTheme} />
        </div>
        <h1 className="mb-8 text-center text-3xl font-bold text-emerald-700 sm:text-4xl dark:text-emerald-400">Персонажі Rick and Morty</h1>

        <SearchInput ref={searchInputRef} value={searchInput} onChange={setSearchInput} />

        {state.status === 'loading' && <Loader />}
        {state.status === 'error' && <ErrorMessage onRetry={retry} />}
        {/* Always mounted so screen readers announce the message when it appears. */}
        <p aria-live="polite" className={isEmpty ? 'py-24 text-center text-slate-600 dark:text-slate-300' : undefined}>
          {isEmpty && 'Персонажів не знайдено'}
        </p>
        {state.status === 'success' && state.characters.length > 0 && (
          <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {state.characters.map((character) => (
              <li key={character.id}>
                <CharacterCard character={character} onSelect={openDetails} />
              </li>
            ))}
          </ul>
        )}
      </main>
      {selectedCharacter && (
        <CharacterDetailsModal key={selectedCharacter.id} character={selectedCharacter} onClose={closeDetails} />
      )}
    </div>
  )
}

export default App
