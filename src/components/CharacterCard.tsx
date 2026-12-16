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

interface CharacterCardProps {
  character: Character
}

export function CharacterCard({ character }: CharacterCardProps) {
  const dotClass = getStatusDotClass(character.status)

  return (
    <article className="overflow-hidden rounded-xl bg-white shadow-lg ring-1 ring-slate-900/10 dark:bg-slate-800 dark:ring-white/10">
      <img
        src={character.image}
        alt={character.name}
        loading="lazy"
        width={300}
        height={300}
        className="aspect-square w-full bg-slate-200 object-cover dark:bg-slate-700"
      />
      <div className="space-y-2 p-4">
        <h2 className="truncate text-lg font-semibold text-slate-900 dark:text-white" title={character.name}>
          {character.name}
        </h2>
        <dl className="space-y-1 text-sm">
          <div className="flex items-center gap-2">
            <dt className="text-slate-600 dark:text-slate-400">Статус:</dt>
            <dd className="flex items-center gap-1.5 text-slate-800 dark:text-slate-100">
              <span className={`inline-block h-2.5 w-2.5 rounded-full ${dotClass}`} aria-hidden="true" />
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
