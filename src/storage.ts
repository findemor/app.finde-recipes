import { readLibrary, type Library, type Recipe } from './model.ts'

export const key = 'recetario.v1'
async function digest(value: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return Array.from(new Uint8Array(bytes), (x) => x.toString(16).padStart(2, '0')).join('')
}
// Compare the original content, ignoring only favorite and week membership.
const retired = new Map<string, [string, string]>([
  ['example-0', ['Legumbres', '421a0ed9648397c7a72ad23c31823cee891e78d0afad862b523d5e84e4304d52']],
  ['example-1', ['Pasta', 'a919a02dad96cc2f4938e6b7bc8e37e8a0a02c93c40c25d41f5b5c2c24a3b4d8']],
  ['example-3', ['Huevos', '00fef0d72a3df1299e873d7ae0b8ef2dfb14bfd0102457e5caa2371ce99b9650']],
  ['example-4', ['Verduras', '4c3379840e02d988bf1d9913c405e962b2279d75b5519f93b43d3a7d858b29fd']],
  ['example-6', ['Dulces', 'bd741eaa69209b8cd967d131080229797c6805d8172fa4cf7929e5cc59d64c48']],
  ['example-7', ['Arroces', '4e695404ad79516029f039b63b507aec74a6a4774f957effdd69179473c15d6d']],
  ['example-8', ['Dulces', 'bc62029407976fd261a02a78ecbf9a0caa279fe9a509bdb70124e051129642f7']],
  ['example-2', ['Otros', 'f062b1e2407e7ec3e83e1f3d31827abe902f7a1d4abaee93164f50973231046b']],
  ['example-5', ['Otros', '2baae37ac577250bf0c419244f8e5ffeafa150a344b783dd7c96fe86dbbf4345']],
])

export async function readCleanLibrary(raw: string): Promise<Library> {
  const library = readLibrary(raw)
  const clean = async (recipes: Recipe[]) => {
    const kept: Recipe[] = []
    for (const r of recipes) {
      const sample = retired.get(r.id)
      const originalPhoto = './plato-' + r.id.slice(8) + '.webp'
      if (
        sample &&
        !r.source &&
        (!r.photo || r.photo === originalPhoto) &&
        r.category === sample[0] &&
        (await digest(
          JSON.stringify([r.title, r.meals, r.minutes, r.ingredients, r.spices, r.steps]),
        )) === sample[1]
      )
        continue
      if (/^\.\/plato-\d\.webp$/.test(r.photo)) r.photo = ''
      kept.push(r)
    }
    return kept
  }
  library.recipes = await clean(library.recipes)
  for (const week of library.weeks) week.recipes = await clean(week.recipes)
  library.weeks = library.weeks.filter((week) => week.recipes.length)
  return library
}

export async function migrateLocal() {
  const previous = localStorage.getItem(key)
  let raw = previous
  if (raw === null) {
    // Read only the exact old key, preserving the original storage.
    for (const candidate of Object.keys(localStorage)) {
      if (
        candidate.endsWith('.recipes.v1') &&
        (await digest(candidate)) === 'd0a463092517e3ca791954a838754e58c05708da7a9a5ea92ac622a65e9bf1b9'
      ) {
        raw = localStorage.getItem(candidate)
        break
      }
    }
  }
  if (raw === null || (previous !== null && !raw.includes('example-'))) return
  const cleaned = JSON.stringify(await readCleanLibrary(raw))
  if (cleaned !== previous && localStorage.getItem(key) === previous) localStorage.setItem(key, cleaned)
}
let snapshot: string | null
export function initialBook() {
  const raw = localStorage.getItem(key)
  const parsed = raw === null ? { recipes: [], weeks: [] } : readLibrary(raw)
  snapshot = raw
  return parsed
}
export function localSave(book: Library) {
  if (localStorage.getItem(key) !== snapshot)
    throw Error('Hay cambios en otra pestaña. Cierra la ficha y vuelve a abrirla.')
  const data = JSON.stringify(book)
  localStorage.setItem(key, data)
  snapshot = data
}
const scope = 'https://www.googleapis.com/auth/drive.appdata'
export function signIn(clientId: string) {
  return new Promise<Drive>((resolve, reject) => {
    const fail = () =>
      reject(Error('No se pudo conectar con Google. Comprueba los permisos y las ventanas emergentes.'))
    if (!clientId || !window.google?.accounts?.oauth2) return fail()
    google.accounts.oauth2
      .initTokenClient({
        client_id: clientId,
        scope,
        include_granted_scopes: false,
        error_callback: fail,
        callback: (r) => {
          const seconds = Number(r.expires_in)
          if (
            r.error ||
            !r.access_token ||
            !Number.isFinite(seconds) ||
            seconds <= 0 ||
            r.scope?.trim() !== scope ||
            !google.accounts.oauth2.hasGrantedAllScopes(r, scope)
          )
            return fail()
          resolve(new Drive(r.access_token, seconds))
        },
      })
      .requestAccessToken({ prompt: 'select_account' })
  })
}
const api = 'https://www.googleapis.com/drive/v3/files'
const upload = 'https://www.googleapis.com/upload/drive/v3/files'
const filename = 'recetario-v1.json'
type Meta = { id: string; sha256Checksum?: string }
export class DriveConflict extends Error {
  constructor() {
    super('El recetario ha cambiado en Drive. Actualízalo antes de guardar.')
  }
}
export class Drive {
  #file?: { id: string; checksum: string }
  #token: string
  #controller = new AbortController()
  readonly expiresAt: number
  constructor(token: string, seconds = 3600) {
    this.#token = token
    this.expiresAt = Date.now() + seconds * 1000
  }
  get expired() {
    return !this.#token || Date.now() >= this.expiresAt
  }
  close() {
    this.#token = ''
    this.#controller.abort()
    this.#file = undefined
  }
  private async request(url: string, options: RequestInit = {}) {
    if (this.expired) throw Error('La sesión ha caducado.')
    const resp = await fetch(url, {
      ...options,
      headers: { ...options.headers, Authorization: 'Bearer ' + this.#token },
      cache: 'no-store',
      credentials: 'omit',
      redirect: 'error',
      signal: AbortSignal.any([this.#controller.signal, AbortSignal.timeout(20000)]),
    })
    if (resp.status === 401) this.close()
    if (resp.status === 404) throw new DriveConflict()
    if (!resp.ok)
      throw Error(
        resp.status === 401
          ? 'Sesión caducada. Vuelve a conectar Google.'
          : 'Drive no ha podido completar la operación.',
      )
    return resp
  }
  private async latest(): Promise<Meta | undefined> {
    const params = new URLSearchParams({
      spaces: 'appDataFolder',
      q: "name = '" + filename + "' and trashed = false",
      fields: 'nextPageToken,files(id,sha256Checksum)',
    })
    const data = await (await this.request(api + '?' + params)).json()
    if (data.files.length > 1 || data.nextPageToken)
      throw Error('Hay varias copias del recetario en Drive. Se ha detenido la escritura.')
    return data.files[0]
  }
  private contents(file: { id: string }) {
    return this.request(api + '/' + encodeURIComponent(file.id) + '?alt=media')
  }
  // Inspect the remote file without changing the snapshot used for conflict detection.
  async folderFile() {
    const file = await this.latest()
    if (!file) return null
    const data = await (await this.contents(file)).blob()
    return { name: filename, data: data.slice(0, data.size, 'application/json') }
  }
  async read(): Promise<Library> {
    const file = await this.latest()
    if (!file) {
      this.#file = undefined
      return { recipes: [], weeks: [] }
    }
    const raw = await (await this.contents(file)).text()
    const book = await readCleanLibrary(raw)
    this.#file = { id: file.id, checksum: await digest(raw) }
    return book
  }
  async save(book: Library) {
    const body = JSON.stringify(book)
    if (new Blob([body]).size > 4800000)
      throw Error('El recetario supera el límite de 4,8 MB. Usa enlaces para las fotos.')
    const previous = this.#file
    const current = await this.latest()
    if (current && current.id !== previous?.id) throw new DriveConflict()
    // Drive can increment version for metadata changes. If the list is stale or lacks
    // a checksum, check the actual file by ID before deciding whether to overwrite it.
    if (previous && current?.sha256Checksum !== previous.checksum) {
      const raw = await (await this.contents(previous)).text()
      if ((await digest(raw)) !== previous.checksum) throw new DriveConflict()
    }
    const checksum = await digest(body)
    let result
    if (previous) {
      result = await this.request(
        upload + '/' + encodeURIComponent(previous.id) + '?uploadType=media&fields=id',
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body,
        },
      )
    } else {
      const boundary = crypto.randomUUID()
      const meta = JSON.stringify({
        name: filename,
        parents: ['appDataFolder'],
        mimeType: 'application/json',
      })
      const part = '--' + boundary + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'
      result = await this.request(upload + '?uploadType=multipart&fields=id', {
        method: 'POST',
        headers: { 'Content-Type': 'multipart/related; boundary=' + boundary },
        body: part + meta + '\r\n' + part + body + '\r\n--' + boundary + '--',
      })
    }
    const { id } = await result.json()
    if (!id) throw Error('Drive no ha confirmado el guardado. Actualiza el recetario.')
    this.#file = { id, checksum }
  }
}
