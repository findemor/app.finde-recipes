import { general, vegetarian } from './sites.mjs'
import { recipeCard } from './recipe-card.mjs'

const domain = (url) => url.hostname.replace(/^www\./, '')
const hosts = new Map()
for (const site of [...vegetarian, ...general]) {
  hosts.set(domain(new URL(site.url)), site.prefix ?? '/')
  for (const alias of site.aliases ?? []) hosts.set(alias, '/')
}
export function approved(input) {
  const u = new URL(input)
  const prefix = hosts.get(domain(u))
  if (
    u.protocol !== 'https:' ||
    u.port ||
    u.username ||
    u.password ||
    !prefix ||
    !u.pathname.startsWith(prefix)
  )
    throw Error('Sitio no admitido')
  u.search = ''
  u.hash = ''
  return u
}
export function scripts(html, host = '') {
  const blocks = Array.from(
    html.matchAll(
      /<script\b(?=[^>]*\stype\s*=\s*(?:"application\/ld\+json"|'application\/ld\+json'|application\/ld\+json(?=[\s>])))[^>]*>([\s\S]*?)<\/script\s*>/gi,
    ),
    (m) => m[1],
  )
  const card = recipeCard(html, host)
  // Some themes collapse all ingredients into one string in their JSON-LD.
  if (card) blocks.unshift(JSON.stringify(card))
  return blocks
}
export async function collect(input) {
  let u = approved(input)
  const signal = AbortSignal.timeout(9000)
  for (let redirects = 0; redirects < 4; redirects++) {
    const res = await fetch(u, { redirect: 'manual', signal, headers: { accept: 'text/html' } })
    if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
      await res.body?.cancel()
      u = approved(new URL(res.headers.get('location'), u))
      continue
    }
    if (!res.ok || !res.headers.get('content-type')?.includes('text/html') || !res.body)
      throw Error('No hay página')
    let length = 0,
      html = ''
    const decoder = new TextDecoder()
    for await (const chunk of res.body) {
      length += chunk.byteLength
      if (length > 3000000) throw Error('Página demasiado grande')
      html += decoder.decode(chunk, { stream: true })
    }
    return scripts(html + decoder.decode(), domain(u))
  }
  throw Error('Demasiadas redirecciones')
}
export default {
  async fetch(req, env) {
    const origin = env.APP_ORIGIN
    if (!origin || req.headers.get('Origin') !== origin) return new Response(null, { status: 403 })
    const headers = {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'POST',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    }
    if (req.method === 'OPTIONS') return new Response(null, { headers })
    if (
      req.method !== 'POST' ||
      req.headers.get('Content-Type') !== 'application/json' ||
      Number(req.headers.get('Content-Length') ?? Infinity) > 4096
    )
      return new Response(null, { status: 400, headers })
    try {
      return Response.json(await collect((await req.json()).url), { headers })
    } catch {
      return Response.json([], { status: 422, headers })
    }
  },
}
