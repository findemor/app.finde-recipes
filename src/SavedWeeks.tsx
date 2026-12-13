import { useState } from 'react'
import { ArrowLeft, Bookmark, CalendarDays, Check, ChevronRight, Pencil, Trash2 } from 'lucide-react'
import { saveWeek, type Recipe, type SavedWeek } from './model'

type Props = {
  create: boolean
  recipes: Recipe[]
  weeks: SavedWeek[]
  busy: boolean
  update: (next: SavedWeek[], message: string) => void
  apply: (week: SavedWeek) => void
}

export function SavedWeeks({ create, recipes, weeks, busy, update, apply }: Props) {
  const [selected, select] = useState<SavedWeek>()
  const [mode, setMode] = useState<'list' | 'name' | 'preview' | 'delete'>(create ? 'name' : 'list')
  const [name, setName] = useState('')
  const count = recipes.filter((r) => r.week).length
  const missing = selected?.recipes.filter((r) => !recipes.some((item) => item.id === r.id)).length

  if (mode === 'name')
    return (
      <form
        className="savedWeeks"
        onSubmit={(event) => {
          event.preventDefault()
          if (busy || !name.trim()) return
          if (selected)
            update(
              weeks.map((w) => (w.id === selected.id ? { ...w, name: name.trim() } : w)),
              'Nombre actualizado',
            )
          else update([saveWeek(name, recipes), ...weeks], 'Semana guardada')
        }}
      >
        <h2>{selected ? 'Cambiar nombre' : 'Guardar semana'}</h2>
        {!selected && (
          <p>
            Guardarás {count} {count === 1 ? 'receta' : 'recetas'}. Después podrás cambiar Mi semana sin
            modificar esta selección.
          </p>
        )}
        <label>
          Nombre de la semana
          <input
            autoFocus
            required
            maxLength={100}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Por ejemplo, Cenas rápidas"
          />
        </label>
        <div className="actions">
          <button className="green" disabled={busy || !name.trim()}>
            <Check />
            {selected ? 'Guardar nombre' : 'Guardar'}
          </button>
          {selected && (
            <button className="plain" type="button" disabled={busy} onClick={() => setMode('preview')}>
              Cancelar
            </button>
          )}
        </div>
      </form>
    )

  if (!selected)
    return (
      <section className="savedWeeks">
        <h2>Semanas guardadas</h2>
        {!weeks.length && (
          <p>Añade recetas a Mi semana y pulsa «Guardar semana» para reutilizar tu selección.</p>
        )}
        {weeks.map((week) => (
          <button
            className="savedRow"
            key={week.id}
            onClick={() => {
              select(week)
              setMode('preview')
            }}
          >
            <Bookmark />
            <span>
              {week.name}
              <small>
                {week.recipes.length} {week.recipes.length === 1 ? 'receta' : 'recetas'}
              </small>
            </span>
            <ChevronRight />
          </button>
        ))}
      </section>
    )

  if (mode === 'delete')
    return (
      <section className="savedWeeks">
        <h2>Eliminar semana</h2>
        <p>
          ¿Eliminar «{selected.name}» de las semanas guardadas? El recetario y Mi semana se conservarán.
        </p>
        <div className="actions">
          <button className="soft" disabled={busy} onClick={() => setMode('preview')}>
            Cancelar
          </button>
          <button
            className="danger"
            disabled={busy}
            onClick={() =>
              update(
                weeks.filter((w) => w.id !== selected.id),
                'Semana eliminada',
              )
            }
          >
            <Trash2 />
            Confirmar eliminación
          </button>
        </div>
      </section>
    )

  return (
    <section className="savedWeeks">
      <button
        className="plain"
        disabled={busy}
        onClick={() => {
          select(undefined)
          setMode('list')
        }}
      >
        <ArrowLeft />
        Semanas guardadas
      </button>
      <h2>{selected.name}</h2>
      <div className="actions">
        <button
          className="plain"
          disabled={busy}
          onClick={() => {
            setName(selected.name)
            setMode('name')
          }}
        >
          <Pencil />
          Cambiar nombre
        </button>
        <button className="danger" disabled={busy} onClick={() => setMode('delete')}>
          <Trash2 />
          Eliminar semana
        </button>
      </div>
      <ul>
        {selected.recipes.map((recipe) => (
          <li className="savedRow" key={recipe.id}>
            {recipe.photo ? (
              <img alt="" src={recipe.photo} referrerPolicy="no-referrer" loading="lazy" />
            ) : (
              <CalendarDays />
            )}
            <span>{recipe.title}</span>
          </li>
        ))}
      </ul>
      <p>Esta selección reemplazará Mi semana. Podrás editarla allí sin cambiar la semana guardada.</p>
      {!!missing && <p>Se recuperarán en el recetario las recetas que habías eliminado.</p>}
      <button className="green" disabled={busy} onClick={() => apply(selected)}>
        <CalendarDays />
        Reemplazar Mi semana
      </button>
    </section>
  )
}
