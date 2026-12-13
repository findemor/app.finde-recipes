// Extract just the recipe fields from older HTML templates without JSON-LD.
// The client handles entity decoding for both sources.
function text(value = '') {
  return value
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function list(html) {
  return Array.from(html.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi), (m) => text(m[1])).filter(Boolean)
}

function easyRecipe(html) {
  const ingredients = [],
    instructions = []
  for (const [, field, value] of html.matchAll(
    /<li\b[^>]*\bitemprop=["'](ingredients|recipeInstructions)["'][^>]*>([\s\S]*?)<\/li>/gi,
  )) {
    const target = field === 'ingredients' ? ingredients : instructions
    target.push(text(value))
  }
  return { ingredients, instructions }
}

function blogRecipe(html) {
  const headings = [...html.matchAll(/<h[234]\b[^>]*>([\s\S]*?)<\/h[234]>/gi)]
  const start = headings.find((m) => /^ingredientes\b/i.test(text(m[1])))
  if (!start) return
  const method = headings.find(
    (m) =>
      m.index > start.index &&
      /^(?:preparación|elaboración|método|paso a paso|instrucciones|cómo preparar)\b/i.test(text(m[1])),
  )
  if (!method) return
  const section = html.slice(start.index + start[0].length, method.index)
  let ingredients = list(section)
  if (!ingredients.length) {
    ingredients = section
      .split(/<br\s*\/?>|<\/p>/i)
      .map(text)
      .filter(Boolean)
  }
  const body = html
    .slice(method.index + method[0].length)
    .split(/<\/?(?:article|div|h[234]|section|footer)\b/i, 1)[0]
  const ordered = body.match(/<ol\b[^>]*>([\s\S]*?)<\/ol>/i)
  const instructions = ordered ? list(ordered[1]) : []
  if (!ordered) {
    for (const [, value] of body.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)) {
      const step = text(value)
      if (/^(?:¡?que aproveche|p\.?d[.;:]|si te ha gustado)/i.test(step)) break
      instructions.push(
        ...value
          .split(/<br\s*\/?>/gi)
          .map(text)
          .filter(Boolean),
      )
    }
  }
  return { ingredients, instructions }
}

export function recipeCard(html, host) {
  if (!['delantaldealces.com', 'beginveganbegun.es', 'recetasveganas.net'].includes(host)) return
  const title = html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)
  if (!title) return
  const article = html
    .slice(title.index + title[0].length)
    .split(/<\/article>|<!-- #comments/i, 1)[0]
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
  const card = host === 'delantaldealces.com' ? easyRecipe(article) : blogRecipe(article)
  if (!card?.ingredients.length || !card.instructions.length) return
  const image = html.match(/<meta\b[^>]*property=["']og:image["'][^>]*content=["']([^"']+)["']/i)?.[1]
  const minutes = article.match(/Tiempo Preparación:\s*<\/span>\s*<time[^>]*>\s*(\d+)\s*min/i)?.[1]
  return {
    '@type': 'Recipe',
    name: text(title[1]),
    image: image?.replaceAll('&amp;', '&'),
    recipeIngredient: card.ingredients,
    recipeInstructions: card.instructions,
    prepTime: minutes ? 'PT' + minutes + 'M' : undefined,
  }
}
