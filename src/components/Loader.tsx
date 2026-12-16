export function Loader() {
  return (
    <div role="status" aria-live="polite" className="flex flex-col items-center justify-center gap-4 py-24">
      <span
        className="h-12 w-12 animate-spin rounded-full border-4 border-slate-300 border-t-emerald-600 dark:border-slate-600 dark:border-t-emerald-400"
        aria-hidden="true"
      />
      <p className="text-slate-600 dark:text-slate-300">Завантаження персонажів…</p>
    </div>
  )
}
