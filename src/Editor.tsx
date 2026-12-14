import { useRef, useState, type FormEvent } from 'react'
import {
  ArrowDownToLine,
  Check,
  ChevronDown,
  FileJson,
  Link2,
  NotebookPen,
  Trash2,
  Upload,
} from 'lucide-react'
import { categories, meals, photoUrl, webUrl, type Recipe } from './model'
import { concise, fromJson, fromScripts, fromText } from './extract'

const split = (s: string) =>
  s
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
export function Editor({
  initial,
  text,
  existing,
  sync,
  onSave,
  onRemove,
  busy,
}: {
  initial: Recipe
  text: string
  existing: boolean
  sync?: 'updated' | 'copy'
  onSave: (r: Recipe) => void
  onRemove: () => void
  busy: boolean
}) {
  const [draft, set] = useState({
    ...initial,
    ingredients: initial.ingredients.join('\n'),
    spices: initial.spices.join('\n'),
    steps: initial.steps.join('\n'),
  })
  const [paste, setPaste] = useState(text)
  const [json, setJson] = useState('')
  const [loading, wait] = useState<'url' | 'json' | null>(null)
  const [message, setMessage] = useState('')
  const messageRef = useRef<HTMLParagraphElement>(null)
  function report(text: string) {
    setMessage(text)
    requestAnimationFrame(() => messageRef.current?.scrollIntoView({ block: 'nearest' }))
  }
  const [confirm, ask] = useState(false)
  const [original, keep] = useState('')
  function apply(data: Partial<Recipe>) {
    const short = concise(data.steps || []).join('\n')
    const full = data.steps?.join('\n') || ''
    keep(short && short !== full ? full : '')
    set((d) => ({
      ...d,
      ...data,
      title: data.title || d.title,
      photo: data.photo || d.photo,
      ingredients: data.ingredients?.join('\n') ?? d.ingredients,
      spices: data.spices?.join('\n') ?? d.spices,
      steps: short || full || d.steps,
    }))
    report('Revisa las cantidades, las especias y los pasos antes de guardar.')
  }
  function fillFromJson(input: string) {
    try {
      const { ingredients, spices, steps, ...fields } = fromJson(input)
      set((current) => ({
        ...current,
        ...fields,
        ingredients: ingredients?.join('\n') ?? current.ingredients,
        spices: spices?.join('\n') ?? current.spices,
        steps: steps?.join('\n') ?? current.steps,
      }))
      if (steps !== undefined) keep('')
      report('Ficha rellenada desde el JSON. Revísala antes de guardar.')
    } catch (error) {
      report(error instanceof Error ? error.message : 'No se pudo importar el JSON.')
    }
  }
  async function extract() {
    const url = webUrl(draft.source)
    if (!url) return report('Introduce un enlace https válido.')
    const local = ['localhost', '127.0.0.1'].includes(location.hostname)
    const endpoint = import.meta.env.VITE_IMPORT_URL || (local ? './_import' : '')
    if (!endpoint)
      return report('Importador sin configurar. Pega el texto o guarda el enlace para después.')
    wait('url')
    try {
      const page = new URL(url)
      page.search = ''
      page.hash = ''
      const result = await fetch(endpoint, {
        method: 'POST',
        body: JSON.stringify({ url: page.href }),
        headers: { 'Content-Type': 'application/json' },
        credentials: 'omit',
        signal: AbortSignal.timeout(15000),
      })
      if (!result.ok) throw Error()
      apply(fromScripts(await result.json(), url))
    } catch {
      report('No he podido leer esta página. Puedes pegar el texto o guardar solo el enlace.')
    } finally {
      wait(null)
    }
  }
  function save(e: FormEvent) {
    e.preventDefault()
    const source = webUrl(draft.source),
      photo = photoUrl(draft.photo.trim())
    if (draft.source && !source) return report('El enlace debe empezar por https://')
    if (draft.photo && !photo) return report('Usa un enlace https para la foto.')
    const title = draft.title.trim() || (source ? new URL(source).hostname : '')
    if (!title) return report('Escribe un nombre o pega un enlace.')
    onSave({
      ...draft,
      title,
      photo,
      source,
      ingredients: split(draft.ingredients),
      spices: split(draft.spices),
      steps: split(draft.steps),
    })
  }
  function field(key: 'ingredients' | 'steps' | 'spices', label: string, placeholder: string) {
    return (
      <label>
        {label}
        <textarea
          rows={key === 'spices' ? 2 : 4}
          value={draft[key]}
          placeholder={placeholder}
          onChange={(e) => set({ ...draft, [key]: e.target.value })}
        />
      </label>
    )
  }
  return (
    <form className="editor" onSubmit={save}>
      <h2>{existing ? 'Editar receta' : 'Nueva receta'}</h2>
      <fieldset disabled={busy || loading !== null}>
        <div className="import">
          <label>
            <span>
              <Link2 />
              Enlace de la receta
            </span>
            <div className="row">
              <input
                type="url"
                inputMode="url"
                value={draft.source}
                onChange={(e) => set({ ...draft, source: e.target.value })}
                placeholder="https://…"
              />
              <button type="button" className="green" onClick={extract}>
                {loading === 'url' ? 'Leyendo…' : 'Importar'}
              </button>
            </div>
          </label>
          <small className="importNote">
            Importa solo si la web lo permite. Si tienes dudas, guarda el enlace y escribe tus propias
            notas.
          </small>
          <details open={!!text}>
            <summary>
              <NotebookPen />
              Pegar el texto de una receta <ChevronDown />
            </summary>
            <textarea
              rows={5}
              value={paste}
              onChange={(e) => setPaste(e.target.value)}
              placeholder={'Título\nIngredientes\n200 g de arroz\nSal\nPreparación\nCuece el arroz…'}
            />
            <button
              className="soft"
              type="button"
              disabled={!paste.trim()}
              onClick={() => apply(fromText(paste))}
            >
              <ArrowDownToLine />
              Rellenar ficha
            </button>
          </details>
          <details>
            <summary>
              <FileJson />
              Importar receta en JSON <ChevronDown />
            </summary>
            <textarea
              aria-label="JSON de la receta"
              rows={5}
              value={json}
              onChange={(e) => setJson(e.target.value)}
              placeholder={
                '{\n  "title": "Arroz con verduras",\n  "ingredients": ["200 g de arroz"],\n  "steps": ["Cuece el arroz."]\n}'
              }
            />
            <div className="jsonActions">
              <button
                type="button"
                className="soft"
                disabled={!json.trim()}
                onClick={() => fillFromJson(json)}
              >
                <ArrowDownToLine />
                Rellenar desde JSON
              </button>
              <label className="soft upload">
                <Upload />
                {loading === 'json' ? 'Leyendo JSON…' : 'Abrir archivo JSON'}
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={async (e) => {
                    const file = e.target.files?.[0]
                    e.target.value = ''
                    if (!file) return
                    wait('json')
                    try {
                      const input = await file.text()
                      setJson(input)
                      fillFromJson(input)
                    } catch {
                      report('No se pudo leer el archivo JSON.')
                    } finally {
                      wait(null)
                    }
                  }}
                />
              </label>
            </div>
          </details>
        </div>
        {message && (
          <p ref={messageRef} role="status">
            {message}
          </p>
        )}
        <label>
          Nombre
          <input
            value={draft.title}
            placeholder="Nombre del plato"
            onChange={(e) => set({ ...draft, title: e.target.value })}
          />
        </label>
        <div className="pair">
          <label>
            Ingrediente principal
            <select value={draft.category} onChange={(e) => set({ ...draft, category: e.target.value })}>
              {categories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label>
            Tiempo (min)
            <input
              type="number"
              min="0"
              max="99999"
              placeholder="Opcional"
              value={draft.minutes || ''}
              onChange={(e) => set({ ...draft, minutes: Number(e.target.value) })}
            />
          </label>
        </div>
        <div>
          Momento del día
          <div className="choices">
            {meals.map((m) => (
              <button
                type="button"
                key={m}
                aria-pressed={draft.meals.includes(m)}
                onClick={() => set({ ...draft, meals: toggle(draft.meals, m) })}
              >
                {m}
              </button>
            ))}
          </div>
        </div>
        <label>
          Foto (URL)
          <input
            value={draft.photo}
            onChange={(e) => set({ ...draft, photo: e.target.value })}
            placeholder="https://…"
          />
        </label>
        {field('ingredients', 'Ingredientes', 'Un ingrediente por línea, con su cantidad')}
        {field('spices', 'Especias y condimentos', 'Una especia por línea')}
        {field('steps', 'Preparación', 'Un paso por línea')}
        {original && (
          <button
            className="plain"
            type="button"
            onClick={() => {
              set({ ...draft, steps: original })
              keep('')
            }}
          >
            Restaurar pasos sin resumir
          </button>
        )}
        {sync === 'updated' && (
          <p role="status">Recetario actualizado. Ya puedes guardar el borrador.</p>
        )}
        {sync === 'copy' && (
          <p role="alert">
            Esta receta se modificó o se eliminó en Drive. Puedes guardar tu borrador como una receta
            nueva.
          </p>
        )}
        <div className="actions">
          <button className="green" type="submit">
            <Check />
            {sync === 'copy' ? 'Guardar como copia' : 'Guardar receta'}
          </button>
          {existing && (
            <button type="button" className="danger" onClick={() => (confirm ? onRemove() : ask(true))}>
              <Trash2 />
              {confirm ? 'Confirmar borrado' : 'Eliminar'}
            </button>
          )}
        </div>
      </fieldset>
    </form>
  )
}
export function toggle(a: string[], s: string) {
  return a.includes(s) ? a.filter((x) => x !== s) : [...a, s]
}
