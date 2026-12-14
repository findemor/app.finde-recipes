import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { readFile } from 'node:fs/promises'
import { createServer } from 'vite'
import { empty } from '../src/model.ts'

// Use a disposable client identifier and intercept all Google requests in this context.
process.env.VITE_GOOGLE_CLIENT_ID = '123456789-test.apps.googleusercontent.com'
process.env.VITE_IMPORT_URL = ''
const server = await createServer({ server: { host: 'localhost', port: 0 }, logLevel: 'error' })
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome' })
try {
  await server.listen()
  const origin = new URL(server.resolvedUrls.local[0]).origin
  const page = await browser.newPage()
  page.setDefaultTimeout(5000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const scope = 'https://www.googleapis.com/auth/drive.appdata'
  const google = page.getByRole('button', { name: 'Continuar con Google' })
  let calls = 0
  let emptyFolder = false
  let version = 1
  let firstBook = [{ ...empty(), title: 'Receta primera' }]
  let importRequest
  await page.route('**/*', async (route) => {
    const req = route.request()
    const url = new URL(req.url())
    const token = req.headers().authorization
    if (token && url.origin !== 'https://www.googleapis.com') errors.push('Token fuera de Drive')
    if (url.origin === origin) {
      if (url.pathname === '/_import') {
        importRequest = req.postDataJSON()
        return route.fulfill({ json: [] })
      }
      return route.continue()
    }
    if (url.href === 'https://accounts.google.com/gsi/client') {
      return route.fulfill({
        contentType: 'text/javascript',
        body: `
        window.google = { accounts: { oauth2: {
          hasGrantedAllScopes: (response, expected) => response.scope === expected,
          initTokenClient(options) {
            window.requested = [options.scope,options.include_granted_scopes]
            return {requestAccessToken(){
              options.callback({access_token:window.identity,expires_in:window.lifetime||3600,
                scope:window.denied ? '' : options.scope})
            }}
          }
        } } }
      `,
      })
    }
    if (url.origin !== 'https://www.googleapis.com') return route.abort()
    calls++
    if (token === 'Bearer revoked') return route.fulfill({ status: 401, json: {} })
    const id = token?.split(' ')[1]
    if (!id) return route.abort()
    if (url.searchParams.get('spaces') === 'appDataFolder')
      return route.fulfill({ json: { files: emptyFolder ? [] : [{ id, version: String(version) }] } })
    if (!url.pathname.endsWith('/' + id)) errors.push('Cruce de sesiones')
    if (id === 'primera') {
      if (req.method() === 'PATCH') {
        firstBook = req.postDataJSON()
        // A server-side metadata update increments the version after the upload.
        version += 2
        return route.fulfill({ json: { id, version: String(version - 1) } })
      }
      return route.fulfill({ json: firstBook })
    }
    return route.fulfill({ json: [{ ...empty(), title: 'Receta ' + id }] })
  })
  await page.goto(origin)
  await page.evaluate(() => {
    window.identity = 'primera'
    window.denied = true
  })
  await google.click()
  await page.getByRole('alert').waitFor()
  assert.equal(calls, 0)
  assert.deepEqual(await page.evaluate(() => window.requested), [scope, false])
  await page.evaluate(() => {
    window.denied = false
  })
  await google.click()
  await page.getByText('Receta primera').waitFor()
  await page.getByRole('button', { name: 'Añadir receta' }).click()
  await page
    .locator('input[type=url]')
    .fill('https://danzadefogones.com/tofu-en-adobo/?utm_source=prueba#paso')
  await page.getByRole('button', { name: 'Importar', exact: true }).click()
  await page.getByRole('status').waitFor()
  assert.deepEqual(importRequest, { url: 'https://danzadefogones.com/tofu-en-adobo/' })
  await page.getByRole('button', { name: 'Cerrar', exact: true }).click()
  assert.deepEqual(await page.evaluate(() => [localStorage.length, sessionStorage.length]), [0, 0])
  await page.getByLabel('Mi cuenta').click()
  const folder = page.getByRole('button', { name: 'Ver carpeta de datos de Drive' })
  await folder.click()
  const link = page.getByRole('link', { name: 'Descargar recetario-v1.json' })
  await link.waitFor()
  const settings = page.getByRole('link', { name: 'configuración de Drive' })
  assert.equal(await settings.getAttribute('href'), 'https://drive.google.com/drive/settings')
  assert.equal(await settings.getAttribute('rel'), 'noopener noreferrer')
  await page.setViewportSize({ width: 320, height: 680 })
  assert.ok(await page.locator('dialog').evaluate((el) => el.scrollWidth <= el.clientWidth))
  const download = page.waitForEvent('download')
  await link.click()
  const result = await download
  assert.equal(result.suggestedFilename(), 'recetario-v1.json')
  assert.equal(JSON.parse(await readFile(await result.path(), 'utf8'))[0].title, 'Receta primera')
  await page.getByRole('button', { name: 'Ocultar carpeta' }).click()
  emptyFolder = true
  await folder.click()
  await page.getByText(/La carpeta está vacía/).waitFor()
  assert.equal(await link.count(), 0)
  emptyFolder = false
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.getByRole('button', { name: 'Cerrar', exact: true }).click()
  const name = page.getByLabel('Nombre', { exact: true })
  const save = page.getByRole('button', { name: 'Guardar receta', exact: true })
  const refresh = page.getByRole('button', { name: 'Actualizar y conservar borrador' })
  for (const title of ['Segunda ficha', 'Tercera ficha']) {
    await page.getByLabel('Añadir receta').click()
    await name.fill(title)
    await save.click()
    await page.getByText(title, { exact: true }).waitFor()
  }
  assert.equal(firstBook.recipes.length, 3)
  await page.setViewportSize({ width: 360, height: 760 })
  await page.getByLabel('Añadir receta').click()
  await name.fill('Mi borrador')
  version++
  firstBook.recipes.unshift({ ...empty(), title: 'Desde el móvil' })
  await save.click()
  await refresh.click()
  await page.getByText(/Recetario actualizado/).waitFor()
  assert.equal(await name.inputValue(), 'Mi borrador')
  await save.click()
  await page.getByText('Mi borrador', { exact: true }).waitFor()
  await page.getByText('Desde el móvil', { exact: true }).waitFor()
  assert.equal(firstBook.recipes.length, 5)
  await page.locator('article .open').first().click()
  await page.getByRole('button', { name: 'Editar', exact: true }).click()
  await name.fill('Mi edición')
  version++
  firstBook.recipes[0].title = 'Edición remota'
  await save.click()
  await refresh.click()
  await page.getByRole('button', { name: 'Guardar como copia' }).click()
  await page.getByText('Mi edición', { exact: true }).waitFor()
  assert.deepEqual(
    firstBook.recipes.slice(0, 2).map((r) => r.title),
    ['Mi edición', 'Edición remota'],
  )
  assert.notEqual(firstBook.recipes[0].id, firstBook.recipes[1].id)
  assert.deepEqual(await page.evaluate(() => [localStorage.length, sessionStorage.length]), [0, 0])
  await page.getByLabel('Mi cuenta').click()
  await page.getByText('Cerrar sesión').click()
  await google.waitFor()
  assert.equal(await page.locator('article').count(), 0)
  await page.evaluate(() => {
    window.identity = 'segunda'
    window.lifetime = 1
  })
  await google.click()
  await page.getByText('Receta segunda').waitFor()
  assert.equal(await page.getByText('Receta primera').count(), 0)
  await google.waitFor()
  assert.equal(await page.locator('article').count(), 0)
  await page.evaluate(() => {
    window.identity = 'revoked'
  })
  await google.click()
  await page.getByText(/No se ha abierto/).waitFor()
  await page.getByText('Usar en este navegador').click()
  await page.getByText('Guarda tu primera receta').waitFor()
  assert.equal(await page.locator('article').count(), 0)
  assert.equal(await page.getByText(/Receta (primera|segunda)/).count(), 0)
  await page.getByLabel('Mi cuenta').click()
  assert.equal(await folder.count(), 0)
  assert.equal(await settings.count(), 0)
  assert.equal(await link.count(), 0)
  assert.deepEqual(errors, [])
  console.log('Permiso mínimo, aislamiento, cierre, caducidad y revocación OK')
} finally {
  await browser.close()
  await server.close()
}
