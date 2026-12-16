import { CharacterCard } from './components/CharacterCard'
import { ErrorMessage } from './components/ErrorMessage'
import { Loader } from './components/Loader'
import { useCharacters } from './hooks/useCharacters'

function App() {
  const { state, retry } = useCharacters()

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100">
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <h1 className="mb-8 text-center text-3xl font-bold text-emerald-400 sm:text-4xl">Персонажі Rick and Morty</h1>

        {state.status === 'loading' && <Loader />}
        {state.status === 'error' && <ErrorMessage onRetry={retry} />}
        {state.status === 'success' && (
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
