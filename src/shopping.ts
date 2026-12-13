import { fold } from './model.ts'

// Convert only explicit measures. A spoonful and a weight stay on separate lines.
const measures: Record<string, [string, number]> = {
  g: ['g', 1],
  gr: ['g', 1],
  gramo: ['g', 1],
  gramos: ['g', 1],
  kg: ['g', 1000],
  kilo: ['g', 1000],
  kilos: ['g', 1000],
  ml: ['ml', 1],
  l: ['ml', 1000],
  litro: ['ml', 1000],
  litros: ['ml', 1000],
}
const fractions: Record<string, number> = {
  '¼': 0.25,
  '½': 0.5,
  '¾': 0.75,
  '1/4': 0.25,
  '1/2': 0.5,
  '3/4': 0.75,
}
const format = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 6, useGrouping: false })

function parse(line: string) {
  // Leave ambiguous thousands separators and mixed fractions as written.
  const match = /^([¼½¾]|1\/2|[13]\/4|\d+(?:[.,]\d{1,2})?)(?:\s*([a-z]+)\.?)?\s+(.+)$/i.exec(line)
  if (!match) return
  const [, amount, word, rest] = match
  const value = fractions[amount] ?? Number(amount.replace(',', '.'))
  if (!Number.isFinite(value) || value <= 0) return
  const unit = word?.toLowerCase()
  if (Object.hasOwn(measures, unit)) {
    const [base, factor] = measures[unit]
    return { amount: value * factor, unit: base, name: rest.replace(/^de\s+/i, '') }
  }
  const name = line.slice(amount.length).trim()
  const spoon = /^(cucharada|cucharadita|pizca|diente|taza|rebanada)s? de (.+)$/i.exec(name)
  if (spoon) return { amount: value, unit: spoon[1].toLowerCase(), name: spoon[2] }
  if (/^huevos?$/i.test(name)) return { amount: value, unit: '', name: 'huevo' }
  if (/^(?:limón|limones)$/i.test(name)) return { amount: value, unit: '', name: 'limón' }
}

export function combineLines(lines: string[]) {
  const groups = new Map<string, { line: string; quantity: ReturnType<typeof parse>; count: number }>()
  for (const raw of lines) {
    const line = raw.trim().replace(/\s+/g, ' ')
    if (!line) continue
    const quantity = parse(line)
    const key = quantity ? quantity.unit + ':' + fold(quantity.name) : 'text:' + fold(line)
    const previous = groups.get(key)
    if (!previous) groups.set(key, { line, quantity, count: 1 })
    else {
      previous.count++
      if (previous.quantity && quantity) previous.quantity.amount += quantity.amount
    }
  }
  return Array.from(groups.values(), ({ line, quantity, count }) => {
    if (count === 1) return line
    if (!quantity) return /\d|[¼½¾]/.test(line) ? line + ' × ' + count : line
    const { amount, unit, name } = quantity
    const number = format.format(amount)
    if (!unit) return number + ' ' + (amount <= 1 ? name : name === 'limón' ? 'limones' : 'huevos')
    const plural = amount > 1 && unit !== 'ml' && unit !== 'g' ? 's' : ''
    return number + ' ' + unit + plural + ' de ' + name
  })
}
