import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { general, vegetarian } from '../sites.mjs'
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome' })
try {
  const ctx = await browser.newContext()
  const base = 'https://example.test/recetario/'
  await ctx.route('**/*', (route) => {
    const url = route.request().url()
    if (!url.startsWith(base)) return route.abort()
    const suffix = new URL(url).pathname.slice('/recetario/'.length)
    return route.fulfill({ path: resolve('dist', suffix || 'index.html') })
  })
  const a = await ctx.newPage(),
    b = await ctx.newPage()
  await a.goto(base)
  assert.equal(await a.locator('link[rel=icon]').evaluate((el) => el.href), base + 'aguacate.svg')
  const icons = await a.evaluate(async () => {
    const manifest = await (await fetch(document.querySelector('link[rel=manifest]').href)).json()
    return Promise.all(
      manifest.icons.map(async (icon) => {
        const img = new Image()
        img.src = icon.src
        await img.decode()
        return [icon.src, img.naturalWidth, img.naturalHeight]
      }),
    )
  })
  assert.deepEqual(icons, [
    ['aguacate-192.png', 192, 192],
    ['aguacate-512.png', 512, 512],
  ])
  const opening = ctx.waitForEvent('page', { timeout: 5000 })
  await a.getByRole('link', { name: 'Aviso legal y privacidad' }).click()
  const legal = await opening
  legal.setDefaultTimeout(5000)
  await legal.getByRole('heading', { name: 'Aviso legal y privacidad' }).waitFor()
  assert.equal(legal.url(), base + 'aviso-legal.html')
  assert.equal(await legal.locator('script').count(), 0)
  await legal.setViewportSize({ width: 320, height: 680 })
  assert.ok(await legal.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await legal.getByRole('link', { name: /Licencias de bibliotecas/ }).click()
  await legal
    .getByText(/SIL Open Font License/)
    .first()
    .waitFor()
  await legal.close()
  for (const p of [a, b]) {
    p.setDefaultTimeout(4500)
    p.on('pageerror', console.error)
    await p.goto(base)
    await p.getByRole('button', { name: 'Usar en este navegador' }).click()
    await p.getByText('Guarda tu primera receta').waitFor()
    assert.equal(await p.locator('article').count(), 0)
    await p.locator('.brand img').evaluate((i) => i.decode())
    assert.equal(
      await p.locator('link[rel=manifest]').evaluate((e) => e.href),
      base + 'manifest.webmanifest',
    )
  }
  await a.getByLabel('Añadir receta').click()
  await b.getByLabel('Añadir receta').click()
  await b.getByLabel('Nombre', { exact: true }).fill('Mi primera receta')
  await b.getByText('Guardar receta').click()
  await b.getByLabel('Añadir a favoritas').first().click()
  await a.getByLabel('Nombre', { exact: true }).fill('Prueba')
  await a.getByText('Guardar receta').click()
  await a.getByText('Hay cambios en otra pestaña.', { exact: false }).waitFor()
  await a.getByLabel('Cerrar').click()
  await a.getByLabel('Quitar de favoritas').first().waitFor()
  assert.equal(await a.getByLabel('Quitar de favoritas').count(), 1)
  await a.getByRole('button', { name: 'Webs' }).click()
  await a.reload()
  await a.getByRole('button', { name: 'Usar en este navegador' }).click()
  for (const [name, sites] of [
    ['Vegetarianas y veganas', vegetarian],
    ['Generales', general],
  ]) {
    const links = a.getByRole('region', { name }).getByRole('link')
    await links.first().waitFor()
    assert.deepEqual(
      await links.evaluateAll((items) => items.map((a) => a.href)),
      sites.map((site) => site.url),
    )
    assert.ok(
      await links.evaluateAll((items) =>
        items.every((a) => a.target === '_blank' && a.relList.contains('noopener')),
      ),
    )
  }
  await a.getByRole('searchbox').fill('ingles')
  assert.ok(await a.getByRole('link', { name: 'Aviso legal y privacidad' }).isVisible())
  assert.equal(
    await a.locator('.directory').getByRole('link').count(),
    [...vegetarian, ...general].filter((site) => site.english).length,
  )
  await a.getByRole('button', { name: 'Recetario' }).click()
  await a.waitForSelector('article')
  console.log('Producción en subdirectorio, recursos, cambios entre pestañas y directorio OK')
} finally {
  await browser.close()
}
