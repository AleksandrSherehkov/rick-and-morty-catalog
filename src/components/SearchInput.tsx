import { useId } from 'react'

interface SearchInputProps {
  value: string
  onChange: (value: string) => void
}

export function SearchInput({ value, onChange }: SearchInputProps) {
  const inputId = useId()
  const hintId = useId()

  return (
    <div className="mx-auto mb-8 max-w-md">
      <label htmlFor={inputId} className="mb-2 block text-sm font-medium text-slate-300">
        Пошук за ім'ям
      </label>
      <input
        id={inputId}
        type="search"
        value={value}
        onChange={(event) => {
          onChange(event.target.value)
        }}
        placeholder="Наприклад, Rick"
        aria-describedby={hintId}
        autoComplete="off"
        className="w-full rounded-lg bg-slate-800 px-4 py-2 text-slate-100 ring-1 ring-white/10 placeholder:text-slate-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
      />
      <p id={hintId} className="mt-2 text-xs text-slate-400">
        Введіть ім'я персонажа англійською мовою
      </p>
    </div>
  )
}
