import { decodeHTML } from 'entities'
import { categories, fold, meals, webUrl, type Recipe } from './model.ts'

const spice =
  /\b(sal|pimienta|pimenton|comino|curcuma|canela|oregano|nuez moscada|albahaca|perejil|romero|tomillo|laurel|azafran|curry|jengibre|clavo|cilantro|eneldo|chile|cayena|ajo en polvo|vainilla|menta|cardamomo|especias|guindilla|chili)\b/
const englishSpice =
  /\b(salt|black pepper|white pepper|paprika|cumin|turmeric|cinnamon|nutmeg|basil|parsley|rosemary|thyme|bay lea(?:f|ves)|ginger|coriander|dill|chilli|cayenne|garlic powder|vanilla|mint|cardamom|garam masala|pepper flakes)\b/
const hints = [
  /garbanzo|lenteja|alubia|judia blanca|hummus|frijol|chickpea|lentil|falafel/,
  /pasta|espagueti|macarron|lasaña|lasana|ravioli|spaghetti|tallarines/,
  /calabaz|pepino|verdura|brocoli|gazpacho|berenjena|zanahoria|espinaca|broccoli|spinach|eggplant|carrot/,
  /arroz|risotto|paella|\brice\b/,
  /huevo|tortilla/,
  /tarta|galleta|brownie|chocolate|bizcocho|tortitas/,
]
function classify(title: string, ingredients: string[]) {
  for (const s of [title, ingredients.join(' ')]) {
    const normalized = fold(s)
    const index = hints.findIndex((re) => re.test(normalized))
    if (index >= 0) return categories[index]
    if (/\b(tofu|tempeh|soja|beans?)\b/.test(normalized)) return 'Legumbres'
  }
  return 'Otros'
}
export function separate(lines: string[]) {
  const ingredients: string[] = [],
    spices: string[] = []
  for (const line of lines) (isSpice(line) ? spices : ingredients).push(line)
  return { ingredients, spices }
}
function isSpice(line: string) {
  const normalized = fold(line)
  return spice.test(normalized) || englishSpice.test(normalized)
}
const plain = (s: unknown) =>
  typeof s === 'string'
    ? decodeHTML(s.replace(/<[^>]*>/g, ' '))
        .replace(/\*\*/g, '')
        .replace(/\s+/g, ' ')
        .trim()
    : ''
// Keep complete instructions, quantities and timings. Omit only recognisable asides.
export function concise(paragraphs: string[]) {
  return paragraphs
    .map((p) => {
      const sentences = p.split(/(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚÑ¿¡])/)
      const kept = sentences.filter(
        (s) =>
          /\d|minutos?|horas?|segundos?|grados?|hasta que/i.test(s) ||
          !/^(?:me encanta|en mi casa|en mi opinion|a mi me|como ya sabeis|muchos restaurantes|si te ha gustado|otras? ideas|otros toppings|espero que|puedes ver|tambien te puede|buen provecho|¡que aproveche|la consistencia .+ es algo|al gusto\.)/.test(
            fold(s),
          ),
      )
      return kept
        .join(' ')
        .replace(
          /^(?:A continuación|En primer lugar|Llegados a este punto|Una vez hecho esto|Para empezar|Por último|Finalmente),\s+/i,
          '',
        )
        .replace(/^./, (c) => c.toUpperCase())
    })
    .filter(Boolean)
}
function steps(item: any): string[] {
  if (Array.isArray(item)) return item.flatMap(steps)
  if (typeof item === 'string')
    return item
      .split(/\n|<\/p>|<br\s*\/?>/i)
      .map(plain)
      .filter(Boolean)
  if (item?.itemListElement) return steps(item.itemListElement)
  return item?.text ? steps(item.text) : []
}
function findRecipe(o: any): any {
  if (!o || typeof o !== 'object') return
  if ([o['@type']].flat().some((t) => typeof t === 'string' && /(^|\/)Recipe$/i.test(t))) return o
  for (const value of Object.values(o)) {
    const found = findRecipe(value)
    if (found) return found
  }
}
export function fromScripts(scripts: string[], source: string): Partial<Recipe> {
  for (const script of scripts) {
    let r
    try {
      r = findRecipe(JSON.parse(script))
    } catch {
      continue
    }
    if (!r) continue
    const title = plain(r.name)
    const lines = steps(r.recipeIngredient ?? r.ingredients).map((s) =>
      s.replace(/(\d)count\b/gi, '$1').replace(/(\d)(g|ml|kg|l)\b/gi, '$1 $2'),
    )
    const image = [r.image].flat()[0]
    const path = typeof image === 'string' ? image : (image?.url ?? image?.contentUrl)
    let photo = ''
    try {
      if (path) photo = webUrl(new URL(path, source).href)
    } catch {}
    const duration = (s: string) => {
      const a = /P(?:(\d+)D)?T(?:(\d+)H)?(?:(\d+)M)?/i.exec(s)
      return Number(a?.[1] || 0) * 1440 + Number(a?.[2] || 0) * 60 + Number(a?.[3] || 0)
    }
    const minutes = duration(r.totalTime) || duration(r.cookTime) + duration(r.prepTime)
    return {
      title,
      ...separate(lines),
      steps: steps(r.recipeInstructions),
      photo,
      category: classify(title, lines),
      minutes,
    }
  }
  throw Error('Sin receta')
}
export function fromText(input: string): Partial<Recipe> {
  const lines = input
    .split(/\n+/)
    .map((s) => s.trim().replace(/^(?:[-*•]|\d+[.)])\s+/, ''))
    .filter(Boolean)
  let section = 'title',
    title = ''
  const ingredients: string[] = [],
    spices: string[] = [],
    instructions: string[] = []
  for (const line of lines) {
    const s = fold(line)
    if (/^ingredientes\b/.test(s)) {
      section = 'ingredients'
      continue
    }
    if (/^(especias|condimentos)\b/.test(s)) {
      section = 'spices'
      continue
    }
    if (
      /^(preparacion|elaboracion|pasos|procedimiento|instrucciones|como hacer|modo de preparacion)\b/.test(
        s,
      )
    ) {
      section = 'steps'
      continue
    }
    if (section === 'title') {
      title = line
      section = 'ingredients'
    } else if (section === 'steps') instructions.push(line)
    else if (section === 'spices' || isSpice(s)) spices.push(line)
    else ingredients.push(line)
  }
  return {
    ...(title ? { title } : {}),
    ingredients,
    spices,
    steps: instructions,
    category: classify(title, ingredients),
  }
}

export function fromJson(input: string) {
  let value: unknown
  try {
    value = JSON.parse(input.replace(/^\uFEFF/, ''))
  } catch {
    throw Error('El JSON tiene un error de sintaxis. Comprueba las comillas y las comas.')
  }
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw Error('El JSON debe contener un objeto con una sola receta.')

  const data = value as Record<string, unknown>
  if (typeof data.title !== 'string' || !data.title.trim())
    throw Error('El campo "title" debe contener el nombre de la receta.')
  const recipe: Partial<Omit<Recipe, 'id' | 'favorite' | 'week'>> & { title: string } = {
    title: data.title.trim(),
  }
  for (const field of ['ingredients', 'spices', 'steps', 'meals'] as const) {
    const list = data[field]
    if (list === undefined) continue
    if (
      !Array.isArray(list) ||
      list.some((item) => typeof item !== 'string' || !item.trim() || /[\r\n]/.test(item))
    )
      throw Error(`El campo "${field}" debe ser una lista de textos, con una sola línea por elemento.`)
    const items = list.map((item) => item.trim())
    if (field === 'meals' && items.some((item) => !meals.includes(item)))
      throw Error(`El campo "meals" admite ${meals.join(', ')}.`)
    recipe[field] = field === 'meals' ? [...new Set(items)] : items
  }
  if (data.category !== undefined) {
    if (typeof data.category !== 'string' || !categories.includes(data.category.trim()))
      throw Error(`El campo "category" admite ${categories.join(', ')}.`)
    recipe.category = data.category.trim()
  }
  if (data.minutes !== undefined) {
    if (
      typeof data.minutes !== 'number' ||
      !Number.isInteger(data.minutes) ||
      data.minutes < 0 ||
      data.minutes > 99999
    )
      throw Error('El campo "minutes" debe ser un número entero entre 0 y 99999.')
    recipe.minutes = data.minutes
  }
  for (const field of ['source', 'photo'] as const) {
    const value = data[field]
    if (value === undefined) continue
    if (typeof value !== 'string')
      throw Error(`El campo "${field}" debe ser una URL HTTPS o una cadena vacía.`)
    const url = webUrl(value.trim())
    if (value.trim() && !url) throw Error(`El campo "${field}" debe ser una URL HTTPS sin credenciales.`)
    recipe[field] = url
  }
  return recipe
}

export function shared(search: string) {
  const params = new URLSearchParams(search)
  const text = params.get('text') || ''
  const source = webUrl(params.get('url') || '') || webUrl(text.match(/https:\/\/\S+/)?.[0] || '')
  return source || text ? { title: params.get('title') || '', source, text: source ? '' : text } : null
}
