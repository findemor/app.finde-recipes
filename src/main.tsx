import React, { useEffect, useRef, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import {
  BookOpen,
  Bookmark,
  BookmarkPlus,
  CalendarDays,
  CalendarPlus,
  CalendarCheck,
  Check,
  ChefHat,
  Clock3,
  Cloud,
  Compass,
  Download,
  ExternalLink,
  FolderOpen,
  Heart,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  UserRound,
  X,
} from 'lucide-react'
import {
  categories,
  clearWeek,
  empty,
  filterBook,
  pending,
  replaceWeek,
  mergeLibrary,
  type Recipe,
  type Library,
} from './model'
import { type Drive, DriveConflict, initialBook, key, localSave, readCleanLibrary } from './storage'
import { Login, type Session } from './Login'
import { shared } from './extract'
import { Editor } from './Editor'
import { Filter } from './Filters'
import { SavedWeeks } from './SavedWeeks'
import { Food } from './Food'
import { Directory } from './Directory'
import { ShoppingList } from './ShoppingList'
import { LegalLink } from './LegalLink'
import '@fontsource-variable/dm-sans'
import '@fontsource-variable/fraunces'
import './style.css'

let incoming = shared(location.search)
if (incoming) history.replaceState(null, '', location.pathname)
const views = ['Recetario', 'Mi semana', 'Favoritas', 'Webs']
const names = ['Mi recetario', 'Mi semana', 'Favoritas', 'Webs de recetas']
const symbols = [BookOpen, CalendarDays, Heart, Compass]
const directoryIndex = views.indexOf('Webs')

function Modal({ children, close, busy }: { children: ReactNode; close: () => void; busy: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      aria-label="Recetario"
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        if (!busy) close()
      }}
      onClick={(e) => {
        if (e.target === ref.current && !busy) close()
      }}
    >
      <div className="inside">
        <button className="round close" aria-label="Cerrar" disabled={busy} onClick={close}>
          <X />
        </button>
        {children}
      </div>
    </dialog>
  )
}

function DriveFolder({
  drive,
  busy,
  run,
}: {
  drive: Drive
  busy: boolean
  run: (action: () => Promise<void>) => Promise<void>
}) {
  const [file, setFile] = useState<{ name: string; url: string } | null>()
  useEffect(
    () => () => {
      if (file) URL.revokeObjectURL(file.url)
    },
    [file],
  )
  const open = file !== undefined
  return (
    <div className="driveFolder">
      <button
        className="plain"
        disabled={busy}
        aria-expanded={open}
        onClick={() => {
          if (open) return setFile(undefined)
          run(async () => {
            const entry = await drive.folderFile()
            if (!drive.expired)
              setFile(entry && { name: entry.name, url: URL.createObjectURL(entry.data) })
          })
        }}
      >
        <FolderOpen />
        {open ? 'Ocultar carpeta' : 'Ver carpeta de datos de Drive'}
      </button>
      {open && (
        <div>
          {file ? (
            <a href={file.url} download={file.name}>
              <Download />
              Descargar {file.name}
            </a>
          ) : (
            <strong>La carpeta está vacía. El archivo se creará al guardar tu primera receta.</strong>
          )}
          <p>
            Google oculta esta carpeta en Drive. Para consultar el espacio que ocupa, abre la{' '}
            <a href="https://drive.google.com/drive/settings" target="_blank" rel="noopener noreferrer">
              configuración de Drive <ExternalLink />
            </a>{' '}
            en el ordenador y elige «Gestionar aplicaciones».
          </p>
        </div>
      )}
    </div>
  )
}

function Cover({ r }: { r: Recipe }) {
  const [failed, setFailed] = useState(false)
  return (
    <div className="cover">
      {r.photo && !failed ? (
        <img
          src={r.photo}
          alt=""
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setFailed(true)}
        />
      ) : (
        <Food index={categories.indexOf(r.category)} />
      )}
      {r.minutes > 0 && (
        <span className="time">
          <Clock3 />
          {r.minutes} min
        </span>
      )}
    </div>
  )
}
function Tags({ r }: { r: Recipe }) {
  return (
    <div className="tags">
      {pending(r) ? <span>Pendiente</span> : r.category}
      {r.meals.map((m) => (
        <React.Fragment key={m}>
          <i />
          {m}
        </React.Fragment>
      ))}
    </div>
  )
}
function Detail({ r, edit, actions }: { r: Recipe; edit: () => void; actions: ReactNode }) {
  return (
    <>
      <Cover r={r} />
      <section className="detail">
        <div className="row">
          <Tags r={r} />
          <button className="plain" onClick={edit}>
            <Pencil />
            Editar
          </button>
        </div>
        <h2>{r.title}</h2>
        <div className="actions">{actions}</div>
        {(['ingredients', 'spices'] as const).map((field, index) => (
          <div key={field}>
            <h3>{index ? 'Especias y condimentos' : 'Ingredientes'}</h3>
            {r[field].map((line, i) => (
              <label className="ingredient" key={i}>
                <input type="checkbox" />
                <span>{line}</span>
              </label>
            ))}
            {!r[field].length && <p>{index ? 'Sin especias indicadas.' : 'Pendientes de añadir.'}</p>}
          </div>
        ))}
        <h3>Preparación</h3>
        <ol>
          {r.steps.map((step, i) => (
            <li key={i}>{step}</li>
          ))}
        </ol>
        {!r.steps.length && <p>Pendiente de añadir.</p>}
        {r.source && (
          <a href={r.source} target="_blank" rel="noopener noreferrer">
            Ver receta original <ExternalLink />
          </a>
        )}
      </section>
    </>
  )
}
function App() {
  const [session, enter] = useState<Session>()
  const [message, setMessage] = useState('')
  const drive = session?.drive
  function logout(expired = false) {
    drive?.close()
    incoming = null
    history.replaceState(null, '', location.pathname)
    setMessage(expired ? 'Tu sesión ha caducado. Vuelve a entrar con Google.' : '')
    enter(undefined)
  }
  useEffect(() => {
    if (!drive) return
    const expire = () => logout(true)
    const check = () => {
      if (drive.expired) expire()
    }
    const hide = () => logout()
    const timer = window.setTimeout(expire, Math.max(0, drive.expiresAt - Date.now()))
    document.addEventListener('visibilitychange', check)
    window.addEventListener('pagehide', hide)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', check)
      window.removeEventListener('pagehide', hide)
    }
  }, [drive])
  if (!session) return <Login enter={enter} message={message} shared={!!incoming} />
  return <Catalog session={session} logout={logout} />
}

function Catalog({ session, logout }: { session: Session; logout: (expired?: boolean) => void }) {
  const { drive } = session
  const [library, setLibrary] = useState(session.library)
  const { recipes: book, weeks } = library
  const [shoppingRevision, restartList] = useState(0)
  const [received] = useState(() => ({
    ...empty(),
    title: incoming?.title || '',
    source: incoming?.source || '',
  }))
  const [view, setView] = useState(location.hash === '#webs' ? directoryIndex : 0),
    [query, search] = useState(''),
    [selected, choose] = useState<string[]>([]),
    [times, setTimes] = useState<string[]>([])
  const [popup, show] = useState<'account' | 'detail' | 'editor' | 'weeks' | 'saveWeek' | null>(
    incoming ? 'editor' : null,
  )
  const [draft, setDraft] = useState(received)
  const [busy, working] = useState(false),
    [error, fail] = useState<string | DriveConflict>('')
  const [editorSync, setEditorSync] = useState<'updated' | 'copy'>()
  const [notice, notify] = useState<{ text: string; undo?: Recipe[] }>()
  useEffect(() => {
    if (drive) return
    const refresh = () => {
      try {
        setLibrary(initialBook())
      } catch {
        fail('No se pudo leer el recetario de este navegador.')
      }
    }
    const changed = (event: StorageEvent) => {
      if (event.key === key || event.key === null) {
        notify(undefined)
        if (!popup) refresh()
      }
    }
    if (!popup) refresh()
    window.addEventListener('storage', changed)
    return () => window.removeEventListener('storage', changed)
  }, [drive, popup])
  useEffect(() => {
    if (notice) {
      const t = setTimeout(() => notify(undefined), 6000)
      return () => clearTimeout(t)
    }
  }, [notice])
  const current = book.find((r) => r.id === draft.id)
  const week = book.filter((r) => r.week)
  const collection = view === 1 ? week : view === 2 ? book.filter((r) => r.favorite) : book
  const directory = view === directoryIndex
  const shown = directory ? [] : filterBook(collection, query, selected, times)
  const count = week.length
  function navigate(index: number) {
    history.replaceState(null, '', location.pathname + (index === directoryIndex ? '#webs' : ''))
    setView(index)
    search('')
    choose([])
    setTimes([])
    window.scrollTo(0, 0)
  }
  function close() {
    show(null)
    fail('')
    setEditorSync(undefined)
  }
  async function run(action: () => Promise<void>) {
    if (busy) return
    working(true)
    fail('')
    notify(undefined)
    try {
      await action()
    } catch (e) {
      if (drive?.expired) return logout(true)
      if (e instanceof DriveConflict) fail(e)
      else fail(e instanceof Error ? e.message : 'No se pudo guardar.')
    } finally {
      working(false)
    }
  }
  function persist(next: Library, done?: () => void) {
    return run(async () => {
      if (drive) await drive.save(next)
      else localSave(next)
      setLibrary(next)
      done?.()
    })
  }
  function save(recipes: Recipe[], done?: () => void) {
    return persist({ recipes, weeks }, done)
  }
  function saveRecipe(recipe: Recipe) {
    const replace = current && editorSync !== 'copy'
    const next = replace
      ? book.map((item) =>
          item.id === recipe.id ? { ...recipe, week: item.week, favorite: item.favorite } : item,
        )
      : [
          editorSync === 'copy'
            ? { ...recipe, id: crypto.randomUUID(), week: false, favorite: false }
            : recipe,
          ...book,
        ]
    return save(next, () => {
      close()
      if (!replace) navigate(0)
      notify({ text: drive ? 'Receta guardada en Drive' : 'Receta guardada en este navegador' })
    })
  }
  function refreshDrive() {
    if (!drive) return
    return run(async () => {
      const updated = await drive.read()
      setLibrary(updated)
      if (popup === 'editor') {
        const remote = updated.recipes.find((recipe) => recipe.id === draft.id)
        const baseline =
          current && remote ? { ...current, week: remote.week, favorite: remote.favorite } : current
        const changed = JSON.stringify(baseline) !== JSON.stringify(remote)
        setEditorSync(changed || editorSync === 'copy' ? 'copy' : 'updated')
        return
      }
      navigate(0)
      close()
    })
  }
  function actions(r: Recipe, large = false) {
    return (['favorite', 'week'] as const).map((key) => {
      const on = r[key],
        heart = key === 'favorite',
        label = heart
          ? on
            ? 'Quitar de favoritas'
            : 'Añadir a favoritas'
          : on
            ? 'Quitar de Mi semana'
            : 'Añadir a Mi semana'
      return (
        <button
          key={key}
          className={(large ? 'soft ' : 'round ') + key}
          title={label}
          aria-label={label}
          aria-pressed={on}
          disabled={busy}
          onClick={() => save(book.map((x) => (x.id === r.id ? { ...x, [key]: !on } : x)))}
        >
          {heart ? (
            <Heart fill={on ? 'currentColor' : 'none'} />
          ) : on ? (
            <CalendarCheck />
          ) : (
            <CalendarPlus />
          )}
          {large && (heart ? 'Favorita' : on ? 'En Mi semana' : 'Añadir a Mi semana')}
        </button>
      )
    })
  }
  function edit(recipe: Recipe) {
    setDraft(recipe)
    show('editor')
  }
  function backup() {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(library, null, 2)], { type: 'application/json' }),
    )
    a.download = 'recetario.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }
  const warning = error && (
    <div role="alert">
      {error instanceof DriveConflict ? (
        <div>
          {error.message}
          <button type="button" className="plain syncDrive" disabled={busy} onClick={refreshDrive}>
            <RefreshCw />
            {popup === 'editor' ? 'Actualizar y conservar borrador' : 'Actualizar desde Drive'}
          </button>
        </div>
      ) : (
        error
      )}
      <button className="plain" aria-label="Descartar aviso" onClick={() => fail('')}>
        <X />
      </button>
    </div>
  )
  return (
    <>
      <header>
        <div className="wrap">
          <button className="brand" aria-label="Inicio" onClick={() => navigate(0)}>
            <img src="./aguacate.svg" alt="" />
            Recetario
          </button>
          <nav>
            {views.map((v, i) => {
              const Icon = symbols[i]
              return (
                <button
                  key={v}
                  aria-current={view === i ? 'page' : undefined}
                  onClick={() => navigate(i)}
                >
                  <Icon />
                  {v}
                  {i === 1 && count > 0 && <b>{count}</b>}
                </button>
              )
            })}
          </nav>
          <div className="row">
            <button className="add" aria-label="Añadir receta" onClick={() => edit(empty())}>
              <Plus />
              <span>Añadir receta</span>
            </button>
            <button
              className="account round"
              aria-label="Mi cuenta"
              title={drive ? 'Google Drive' : 'Mi cuenta · En este navegador'}
              onClick={() => show('account')}
            >
              {drive ? <Cloud /> : <UserRound />}
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        <div className="heading">
          <h1>
            {names[view]}
            <svg
              width="32"
              height="32"
              viewBox="0 0 32 32"
              fill="none"
              stroke="currentColor"
              strokeWidth="3.6"
              strokeLinecap="round"
            >
              <path d="m6 13 3-10m4 15 11-10m-6 17 11-2" />
            </svg>
          </h1>
          <div className={directory ? 'tools' : 'tools withFilters'}>
            <label className="search">
              <Search />
              <input
                type="search"
                aria-label={directory ? 'Buscar webs' : 'Buscar recetas'}
                value={query}
                onChange={(e) => search(e.target.value)}
                placeholder={directory ? 'Buscar por web o idioma…' : 'Buscar recetas o ingredientes…'}
              />
            </label>
            {!directory && (
              <>
                <Filter ingredient selected={selected} change={choose} />
                <Filter selected={times} change={setTimes} />
              </>
            )}
          </div>
        </div>
        {directory ? (
          <Directory query={query} />
        ) : (
          <>
            {view === 1 && (
              <div className="reset">
                <div className="actions">
                  <button className="green" onClick={() => show('saveWeek')} disabled={busy || !count}>
                    <BookmarkPlus />
                    Guardar semana
                  </button>
                  <button className="soft" onClick={() => show('weeks')} disabled={busy}>
                    <Bookmark />
                    Semanas guardadas{weeks.length > 0 && <b>{weeks.length}</b>}
                  </button>
                </div>
                {count > 0 && (
                  <div className="weekSummary">
                    <span>
                      {count} {count === 1 ? 'receta' : 'recetas'} esta semana
                    </span>
                    <button
                      className="danger"
                      disabled={busy}
                      onClick={() =>
                        save(clearWeek(book), () => notify({ text: 'Semana vaciada', undo: book }))
                      }
                    >
                      <Trash2 />
                      Vaciar semana
                    </button>
                  </div>
                )}
              </div>
            )}
            {!popup && warning}
            <div className="grid">
              {shown.map((r) => (
                <article key={r.id}>
                  <button
                    className="open"
                    onClick={() => {
                      setDraft(r)
                      show('detail')
                    }}
                  >
                    <Cover r={r} />
                    <div className="caption">
                      <h2>{r.title}</h2>
                      <Tags r={r} />
                    </div>
                  </button>
                  {actions(r)}
                </article>
              ))}
            </div>
            {!shown.length && (
              <section className="empty">
                <ChefHat />
                <h2>
                  {collection.length
                    ? 'Sin resultados'
                    : view === 1
                      ? 'Tu semana está vacía'
                      : view === 2
                        ? 'Aún no tienes favoritas'
                        : 'Guarda tu primera receta'}
                </h2>
                <p>
                  {collection.length
                    ? 'Prueba con otros ingredientes o momentos del día.'
                    : view === 1
                      ? 'Usa el calendario de cada receta para añadirla aquí.'
                      : view === 2
                        ? 'Pulsa el corazón de una receta para guardarla aquí.'
                        : 'Puedes empezar con un enlace o escribirla a mano.'}
                </p>
                <button
                  className="green"
                  onClick={() =>
                    collection.length ? navigate(view) : view ? navigate(0) : edit(empty())
                  }
                >
                  {collection.length ? 'Quitar filtros' : view ? 'Ver recetario' : 'Añadir receta'}
                </button>
              </section>
            )}
          </>
        )}
        {count > 0 && <ShoppingList key={shoppingRevision} recipes={week} visible={view === 1} />}
        {!directory && !drive && (
          <button className="local plain" onClick={() => show('account')}>
            Guardado en este navegador
          </button>
        )}
        <footer className="legalFooter">
          <span>Proyecto personal de prueba, sin fines comerciales</span>
          <LegalLink />
        </footer>
      </main>
      {popup && (
        <Modal key={popup} close={close} busy={busy}>
          {warning}
          {(popup === 'weeks' || popup === 'saveWeek') && (
            <SavedWeeks
              create={popup === 'saveWeek'}
              weeks={weeks}
              recipes={book}
              busy={busy}
              update={(next, message) =>
                persist({ recipes: book, weeks: next }, () => {
                  close()
                  notify({ text: message })
                })
              }
              apply={(saved) =>
                save(replaceWeek(book, saved), () => {
                  close()
                  navigate(1)
                  restartList((v) => v + 1)
                  notify({ text: 'Mi semana actualizada', undo: book })
                })
              }
            />
          )}
          {popup === 'detail' && current && (
            <Detail r={current} actions={actions(current, true)} edit={() => edit(current)} />
          )}
          {popup === 'editor' && (
            <>
              <Editor
                initial={draft}
                existing={!!current && editorSync !== 'copy'}
                sync={editorSync}
                busy={busy}
                text={draft.id === received.id ? incoming?.text || '' : ''}
                onSave={saveRecipe}
                onRemove={() =>
                  save(
                    book.filter((r) => r.id !== draft.id),
                    close,
                  )
                }
              />
            </>
          )}
          {popup === 'account' && (
            <section className="profile">
              <h2>Mi cuenta</h2>
              <LegalLink />
              <h3>{drive ? 'Google Drive' : 'En este navegador'}</h3>
              <p>
                {drive
                  ? 'Los cambios se guardan en tu espacio privado. Actualiza para ver los de otros dispositivos.'
                  : 'Este recetario es local. Otras personas que usen este perfil del navegador podrán verlo.'}
              </p>
              {drive && <DriveFolder drive={drive} busy={busy} run={run} />}
              {drive ? (
                <div className="actions">
                  <button disabled={busy} className="green" onClick={refreshDrive}>
                    <RefreshCw />
                    Actualizar
                  </button>
                  <button className="soft" disabled={busy} onClick={() => logout()}>
                    <LogOut />
                    Cerrar sesión
                  </button>
                </div>
              ) : (
                <button className="soft" disabled={busy} onClick={() => logout()}>
                  <LogOut />
                  Volver al inicio de sesión
                </button>
              )}
              <h3>Copia de seguridad</h3>
              <p>
                La copia incluye recetas y semanas guardadas. Se conservan las que ya tienes al importar.
              </p>
              <div className="actions">
                <button className="soft" onClick={backup}>
                  <Download />
                  Exportar
                </button>
                <label className="soft upload">
                  <Upload />
                  Importar
                  <input
                    disabled={busy}
                    type="file"
                    accept=".json"
                    onChange={async (e) => {
                      const file = e.target.files?.[0]
                      e.target.value = ''
                      if (!file) return
                      try {
                        const items = await readCleanLibrary(await file.text())
                        persist(mergeLibrary(library, items), close)
                      } catch {
                        fail('Elige una copia válida de Recetario.')
                      }
                    }}
                  />
                </label>
              </div>
            </section>
          )}
        </Modal>
      )}
      {notice && (
        <div className="toast" role="status">
          <Check />
          {notice.text}
          {notice.undo && (
            <button onClick={() => save(notice.undo!, () => restartList((v) => v + 1))}>Deshacer</button>
          )}
        </div>
      )}
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
