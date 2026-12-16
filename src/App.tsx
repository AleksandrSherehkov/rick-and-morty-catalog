import { useState } from 'react'
import { CharacterCard } from './components/CharacterCard'
import { ErrorMessage } from './components/ErrorMessage'
import { Loader } from './components/Loader'
import { SearchInput } from './components/SearchInput'
import { ThemeToggle } from './components/ThemeToggle'
import { useCharacters } from './hooks/useCharacters'
import { useDebouncedValue } from './hooks/useDebouncedValue'
import { useTheme } from './hooks/useTheme'

const SEARCH_DEBOUNCE_MS = 300

function App() {
  const [searchInput, setSearchInput] = useState('')
  const query = useDebouncedValue(searchInput, SEARCH_DEBOUNCE_MS).trim()
  const { state, retry } = useCharacters(query)
  const { theme, toggleTheme } = useTheme()
  const isEmpty = state.status === 'success' && state.characters.length === 0

  return (
    <div className="min-h-screen text-slate-900 dark:text-slate-100">
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-4 flex justify-end">
          <ThemeToggle theme={theme} onToggle={toggleTheme} />
        </div>
        <h1 className="mb-8 text-center text-3xl font-bold text-emerald-700 sm:text-4xl dark:text-emerald-400">Персонажі Rick and Morty</h1>

        <SearchInput value={searchInput} onChange={setSearchInput} />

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
                <CharacterCard character={character} />
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  )
}

export default App
