export const categories = ['Legumbres', 'Pasta', 'Verduras', 'Arroces', 'Huevos', 'Dulces', 'Otros']
export const meals = ['Desayuno', 'Comida', 'Cena', 'Postre', 'Otro']
export type Recipe = {
  id: string
  title: string
  source: string
  photo: string
  category: string
  meals: string[]
  minutes: number
  ingredients: string[]
  spices: string[]
  steps: string[]
  favorite: boolean
  week: boolean
}
export function empty(): Recipe {
  return {
    id: crypto.randomUUID(),
    title: '',
    source: '',
    photo: '',
    category: 'Otros',
    meals: [],
    minutes: 0,
    ingredients: [],
    spices: [],
    steps: [],
    favorite: false,
    week: false,
  }
}
export const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
export const pending = (r: Recipe) => !r.steps.length || !(r.ingredients.length + r.spices.length)
export function webUrl(value: string) {
  try {
    const u = new URL(value)
    return u.protocol === 'https:' && !u.username && !u.password ? u.href : ''
  } catch {
    return ''
  }
}
export function photoUrl(s: string) {
  return /^(?:\.\/plato-\d\.webp|data:image\/(?:jpeg|webp|png);base64,[a-zA-Z0-9+/=]+)$/.test(s)
    ? s
    : webUrl(s)
}
export function readBook(raw: string): Recipe[] {
  return validateRecipes(JSON.parse(raw))
}
function validateRecipes(list: unknown): Recipe[] {
  const ids = new Set()
  if (
    !Array.isArray(list) ||
    list.some((r) => {
      if (!r || typeof r.id !== 'string' || !r.id || ids.has(r.id)) return true
      ids.add(r.id)
      if (['Carnes', 'Pescados'].includes(r.category)) r.category = 'Otros'
      if (/^\.\/plato-[25]\.webp$/.test(r.photo)) r.photo = ''
      return (
        !r.title ||
        typeof r.title !== 'string' ||
        typeof r.source !== 'string' ||
        (r.source && !webUrl(r.source)) ||
        typeof r.photo !== 'string' ||
        (r.photo && !photoUrl(r.photo)) ||
        !categories.includes(r.category) ||
        typeof r.favorite !== 'boolean' ||
        typeof r.week !== 'boolean' ||
        !Number.isFinite(r.minutes) ||
        [r.meals, r.ingredients, r.spices, r.steps].some(
          (a) => !Array.isArray(a) || a.some((x) => typeof x !== 'string'),
        ) ||
        r.meals.some((m: string) => !meals.includes(m))
      )
    })
  )
    throw Error('El archivo no es un recetario válido.')
  return list
}
export type SavedWeek = { id: string; name: string; recipes: Recipe[] }
export type Library = { recipes: Recipe[]; weeks: SavedWeek[] }

export function readLibrary(raw: string): Library {
  const data = JSON.parse(raw)
  // Original backups, local storage and Drive files contained just a list of recipes.
  if (Array.isArray(data)) return { recipes: validateRecipes(data), weeks: [] }
  if (!Array.isArray(data?.weeks)) throw Error('El archivo no es un recetario válido.')
  const ids = new Set<string>()
  const weeks = data.weeks.map((week: SavedWeek) => {
    if (
      !week ||
      typeof week.id !== 'string' ||
      !week.id ||
      ids.has(week.id) ||
      typeof week.name !== 'string' ||
      !week.name.trim() ||
      !week.recipes?.length
    )
      throw Error('La semana guardada no es válida.')
    ids.add(week.id)
    return { id: week.id, name: week.name.trim(), recipes: validateRecipes(week.recipes) }
  })
  return { recipes: validateRecipes(data.recipes), weeks }
}

export function saveWeek(name: string, recipes: Recipe[]): SavedWeek {
  const selected = recipes.filter((r) => r.week)
  if (!name.trim() || !selected.length) throw Error('Indica un nombre y añade alguna receta.')
  return { id: crypto.randomUUID(), name: name.trim(), recipes: structuredClone(selected) }
}

export function replaceWeek(book: Recipe[], saved: SavedWeek): Recipe[] {
  const selected = new Set(saved.recipes.map((r) => r.id))
  const existing = new Set(book.map((r) => r.id))
  // Keep the latest version and favorites in the catalog. Recover deleted recipes from the snapshot.
  const missing = saved.recipes
    .filter((r) => !existing.has(r.id))
    .map((r) => ({ ...r, week: true, favorite: false }))
  return [...book.map((r) => ({ ...r, week: selected.has(r.id) })), ...missing]
}

export function mergeLibrary(current: Library, imported: Library): Library {
  function merge<T extends { id: string }>(original: T[], added: T[]) {
    const ids = new Set(original.map((item) => item.id))
    return [...added.filter((item) => !ids.has(item.id)), ...original]
  }
  return {
    recipes: merge(current.recipes, imported.recipes),
    weeks: merge(current.weeks, imported.weeks),
  }
}

export function filterBook(book: Recipe[], query: string, selected: string[], times: string[]) {
  const terms = fold(query).trim().split(/\s+/)
  return book.filter((r) => {
    const haystack = fold([r.title, r.category, ...r.ingredients, ...r.spices].join(' '))
    return (
      (!selected.length || selected.includes(r.category)) &&
      (!times.length || times.some((m) => r.meals.includes(m))) &&
      terms.every((w) => haystack.includes(w))
    )
  })
}
export function clearWeek(book: Recipe[]) {
  return book.map((r) => ({ ...r, week: false }))
}
