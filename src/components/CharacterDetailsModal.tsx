import { useEffect, useId, useRef, type ReactNode } from 'react'
import { getGenderLabel, getSpeciesLabel, getStatusLabel, getUnknownAwareLabel } from '../i18n/labels'
import type { Character } from '../types/character'
import { StatusDot } from './CharacterCard'

interface CharacterDetailsModalProps {
  character: Character
  onClose: () => void
}

interface DetailRowData {
  label: string
  value: string | undefined
  icon?: ReactNode
}

/** A press of the primary pointer that started on the backdrop; `released` is set once it is released there too. */
interface BackdropPress {
  pointerId: number
  released: boolean
}

function isOutside(element: Element, { clientX, clientY }: { clientX: number; clientY: number }): boolean {
  const rect = element.getBoundingClientRect()
  return clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom
}

function labelIfPresent(value: string | undefined, toLabel: (value: string) => string): string | undefined {
  return value === undefined || value.trim() === '' ? undefined : toLabel(value)
}

/**
 * Mounted only while a character is selected: `showModal()` makes the rest of the page inert, moves focus
 * into the dialog and closes it on Escape. Every way of closing goes through the native `close` event.
 */
export function CharacterDetailsModal({ character, onClose }: CharacterDetailsModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const backdropPress = useRef<BackdropPress | null>(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = dialogRef.current
    // The `open` check keeps the StrictMode double effect from calling showModal() twice; no cleanup is needed
    // because removing the element from the DOM also removes it from the top layer.
    if (dialog && !dialog.open) dialog.showModal()
  }, [])

  function close() {
    dialogRef.current?.close()
  }

  const rows: DetailRowData[] = [
    {
      label: 'Статус',
      value: labelIfPresent(character.status, getStatusLabel),
      icon: <StatusDot status={character.status} />,
    },
    { label: 'Вид', value: labelIfPresent(character.species, getSpeciesLabel) },
    { label: 'Підвид', value: labelIfPresent(character.type, getUnknownAwareLabel) },
    { label: 'Стать', value: labelIfPresent(character.gender, getGenderLabel) },
    { label: 'Місце походження', value: labelIfPresent(character.originName, getUnknownAwareLabel) },
    { label: 'Останнє відоме місцеперебування', value: labelIfPresent(character.locationName, getUnknownAwareLabel) },
    {
      label: 'Кількість епізодів',
      value: character.episodeCount === undefined ? undefined : String(character.episodeCount),
    },
  ]

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      // The dialog has no padding and its content fills it, so the dialog itself is the target only for presses on
      // the backdrop. It closes only when the primary pointer is pressed and released outside the dialog box and the
      // click lands on the backdrop, so dragging in or out of the dialog (e.g. selecting text) keeps it open. The
      // release is checked by position because pointer capture (implicit for touch) can retarget `pointerup`.
      // Every new press, cancel or click resets the state, so a previous gesture never leaks into the next one.
      onPointerDown={(event) => {
        const startsOnBackdrop = event.isPrimary && event.button === 0 && event.target === event.currentTarget
        backdropPress.current = startsOnBackdrop ? { pointerId: event.pointerId, released: false } : null
      }}
      onPointerUp={(event) => {
        const press = backdropPress.current
        const releasedOutside =
          press !== null && press.pointerId === event.pointerId && isOutside(event.currentTarget, event)
        backdropPress.current = releasedOutside ? { ...press, released: true } : null
      }}
      onPointerCancel={() => {
        backdropPress.current = null
      }}
      onClick={(event) => {
        const press = backdropPress.current
        backdropPress.current = null
        if (press?.released && event.target === event.currentTarget) close()
      }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg overflow-hidden rounded-xl bg-white p-0 text-slate-900 shadow-xl ring-1 ring-slate-900/10 backdrop:bg-slate-900/60 dark:bg-slate-800 dark:text-slate-100 dark:ring-white/10"
    >
      <div className="max-h-[inherit] overflow-y-auto overscroll-contain">
        <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-800">
          <h2 id={titleId} className="min-w-0 text-xl font-semibold wrap-break-word text-slate-900 dark:text-white">
            {character.name}
          </h2>
          <button
            type="button"
            onClick={close}
            className="inline-flex h-10 shrink-0 cursor-pointer items-center rounded-lg bg-white px-4 font-medium text-slate-700 ring-1 ring-slate-400 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-500 dark:hover:bg-slate-700 dark:focus-visible:outline-emerald-400"
          >
            Закрити
          </button>
        </div>
        <div className="flex flex-col gap-4 p-4 pb-6 sm:flex-row sm:gap-6">
          <img
            src={character.image}
            alt={character.name}
            width={300}
            height={300}
            className="aspect-square w-full rounded-lg bg-slate-200 object-cover sm:w-48 sm:shrink-0 sm:self-start dark:bg-slate-700"
          />
          <dl className="min-w-0 flex-1 space-y-3">
            {rows.map(
              (row) =>
                row.value !== undefined && (
                  <div key={row.label}>
                    <dt className="text-sm text-slate-600 dark:text-slate-400">{row.label}</dt>
                    <dd className="flex items-center gap-1.5 text-slate-900 dark:text-slate-100">
                      {row.icon}
                      <span className="min-w-0 wrap-break-word">{row.value}</span>
                    </dd>
                  </div>
                ),
            )}
          </dl>
        </div>
      </div>
    </dialog>
  )
}
