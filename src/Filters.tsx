import { useEffect, useRef } from 'react'
import { Carrot, ChevronDown, SlidersHorizontal } from 'lucide-react'
import { categories, meals } from './model'
import { Food } from './Food'
import { toggle } from './Editor'

export function Filter({
  ingredient = false,
  selected,
  change,
}: {
  ingredient?: boolean
  selected: string[]
  change: (next: string[]) => void
}) {
  const ref = useRef<HTMLDetailsElement>(null)
  useEffect(() => {
    const dismiss = (e: Event) => {
      if (ref.current && !ref.current.contains(e.target as Node)) ref.current.open = false
    }
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && ref.current?.open) {
        ref.current.open = false
        ref.current.querySelector('summary')?.focus()
      }
    }
    document.addEventListener('click', dismiss)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('click', dismiss)
      document.removeEventListener('keydown', escape)
    }
  }, [])
  return (
    <details className="filter" ref={ref} name="filters">
      <summary
        className={selected.length ? 'selected' : ''}
        aria-label={ingredient ? 'Filtrar por ingrediente principal' : 'Filtrar por momento del día'}
      >
        {ingredient ? <Carrot /> : <SlidersHorizontal />}
        <span>{ingredient ? 'Ingrediente' : 'Momento'}</span>
        {selected.length > 0 && <b>{selected.length}</b>}
        <ChevronDown />
      </summary>
      <div className="menu">
        {(ingredient ? categories : meals).map((value, index) => (
          <label key={value}>
            <input
              type="checkbox"
              checked={selected.includes(value)}
              onChange={() => change(toggle(selected, value))}
            />
            {ingredient && <Food index={index} />}
            {value}
          </label>
        ))}
        <button className="plain" onClick={() => change([])}>
          Limpiar
        </button>
      </div>
    </details>
  )
}
