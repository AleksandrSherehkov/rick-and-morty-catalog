import { useId, type Ref } from 'react'

interface SearchInputProps {
  value: string
  onChange: (value: string) => void
  ref?: Ref<HTMLInputElement>
}

export function SearchInput({ value, onChange, ref }: SearchInputProps) {
  const inputId = useId()
  const hintId = useId()

  return (
    <div className="mx-auto mb-8 max-w-md">
      <label htmlFor={inputId} className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">
        Пошук за ім'ям
      </label>
      <input
        ref={ref}
        id={inputId}
        type="search"
        value={value}
        onChange={(event) => {
          onChange(event.target.value)
        }}
        placeholder="Наприклад, Rick"
        aria-describedby={hintId}
        autoComplete="off"
        className="w-full rounded-lg bg-white px-4 py-2 text-slate-900 ring-1 ring-slate-500 placeholder:text-slate-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus-visible:ring-emerald-400"
      />
      <p id={hintId} className="mt-2 text-xs text-slate-600 dark:text-slate-400">
        Введіть ім'я персонажа англійською мовою
      </p>
    </div>
  )
}
