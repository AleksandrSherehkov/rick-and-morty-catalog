interface ErrorMessageProps {
  onRetry: () => void
}

export function ErrorMessage({ onRetry }: ErrorMessageProps) {
  return (
    <div
      role="alert"
      className="mx-auto flex max-w-md flex-col items-center gap-4 rounded-xl bg-red-50 p-6 text-center ring-1 ring-red-300 dark:bg-red-950/60 dark:ring-red-500/40"
    >
      <p className="text-red-800 dark:text-red-100">Не вдалося завантажити персонажів. Перевірте з'єднання та спробуйте ще раз.</p>
      <button
        type="button"
        onClick={onRetry}
        className="rounded-lg bg-red-600 px-4 py-2 font-medium text-white hover:bg-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 dark:focus-visible:outline-red-300"
      >
        Спробувати ще раз
      </button>
    </div>
  )
}
