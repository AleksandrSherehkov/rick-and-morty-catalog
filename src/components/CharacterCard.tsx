import { getSpeciesLabel, getStatusLabel } from '../i18n/labels'
import type { Character, CharacterStatus } from '../types/character'

const STATUS_DOT_CLASSES: Record<string, string> = {
  Alive: 'bg-emerald-500',
  Dead: 'bg-red-500',
} satisfies Partial<Record<CharacterStatus, string>>

const NEUTRAL_DOT_CLASS = 'bg-slate-400'

function getStatusDotClass(status: string): string {
  return Object.hasOwn(STATUS_DOT_CLASSES, status) ? STATUS_DOT_CLASSES[status] : NEUTRAL_DOT_CLASS
}

export function StatusDot({ status }: { status: string }) {
  return <span className={`inline-block h-2.5 w-2.5 rounded-full ${getStatusDotClass(status)}`} aria-hidden="true" />
}

interface CharacterCardProps {
  character: Character
  onSelect: (character: Character, trigger: HTMLButtonElement) => void
}

export function CharacterCard({ character, onSelect }: CharacterCardProps) {
  return (
    <article className="relative rounded-xl bg-white shadow-lg ring-1 ring-slate-900/10 transition-shadow hover:shadow-xl hover:ring-slate-900/20 dark:bg-slate-800 dark:ring-white/10 dark:hover:ring-white/25">
      <img
        src={character.image}
        alt={character.name}
        loading="lazy"
        width={300}
        height={300}
        className="aspect-square w-full rounded-t-xl bg-slate-200 object-cover dark:bg-slate-700"
      />
      <div className="space-y-2 p-4">
        <h2 className="truncate text-lg font-semibold text-slate-900 dark:text-white" title={character.name}>
          {/* The ::after overlay stretches the button over the whole card (its containing block is the article), so a click anywhere opens the details. */}
          <button
            type="button"
            aria-haspopup="dialog"
            data-character-id={character.id}
            onClick={(event) => {
              onSelect(character, event.currentTarget)
            }}
            className="block w-full cursor-pointer truncate text-left after:absolute after:inset-0 after:rounded-xl after:content-[''] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-emerald-600 dark:focus-visible:after:outline-emerald-400"
          >
            {character.name}
          </button>
        </h2>
        <dl className="space-y-1 text-sm">
          <div className="flex items-center gap-2">
            <dt className="text-slate-600 dark:text-slate-400">Статус:</dt>
            <dd className="flex items-center gap-1.5 text-slate-800 dark:text-slate-100">
              <StatusDot status={character.status} />
              {getStatusLabel(character.status)}
            </dd>
          </div>
          <div className="flex items-center gap-2">
            <dt className="text-slate-600 dark:text-slate-400">Вид:</dt>
            <dd className="text-slate-800 dark:text-slate-100">{getSpeciesLabel(character.species)}</dd>
          </div>
        </dl>
      </div>
    </article>
  )
}
