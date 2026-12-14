import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { seedBrowser } from './fixtures.mjs'
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome' })
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.setDefaultTimeout(4500)
  const base = process.env.APP_URL || 'http://localhost:5173/'
  const btn = (name) => page.getByRole('button', { name, exact: true }).first()
  const count = async (n) => assert.equal(await page.locator('article').count(), n)
  const category = async (name) => {
    await page.getByLabel('Filtrar por ingrediente principal').click()
    await page.locator('.filter').getByLabel(name, { exact: true }).click()
    await page.keyboard.press('Escape')
  }
  await page.goto(base)
  await seedBrowser(page)
  await btn('Usar en este navegador').click()
  await page.waitForSelector('article')
  await count(5)
  await category('Legumbres')
  await count(1)
  await btn('Añadir a Mi semana').click()
  await page.locator('nav button').nth(1).click()
  await count(3)
  const list = page.getByRole('region', { name: 'Lista de la compra' })
  const ingredients = list.getByRole('region', { name: 'Ingredientes' })
  const spices = list.getByRole('region', { name: 'Especias y condimentos' })
  assert.equal(await spices.getByText('Sal', { exact: true }).count(), 1)
  assert.equal(await ingredients.getByText('Sal', { exact: true }).count(), 0)
  await ingredients.getByText('4 cucharadas de aceite de oliva').click()
  await category('Pasta')
  await count(1)
  assert.ok(await ingredients.getByLabel('4 cucharadas de aceite de oliva').isChecked())
  await ingredients.getByText('1 limón').waitFor()
  await btn('Quitar de Mi semana').click()
  await ingredients.getByText('2 cucharadas de aceite de oliva').waitFor()
  assert.equal(await spices.getByText('Albahaca fresca').count(), 0)
  await page.locator('nav button').first().click()
  await category('Pasta')
  await btn('Añadir a Mi semana').click()
  await page.locator('nav button').nth(1).click()
  await ingredients.getByText('4 cucharadas de aceite de oliva').waitFor()
  await btn('Vaciar semana').click()
  await count(0)
  assert.equal(await list.count(), 0)
  await btn('Deshacer').click()
  await count(3)
  assert.equal(await ingredients.getByLabel('4 cucharadas de aceite de oliva').isChecked(), false)
  await page.locator('nav button').nth(2).click()
  await count(3)
  await btn('Quitar de favoritas').click()
  await count(2)
  await page.locator('nav button').first().click()
  await page.getByLabel('Filtrar por momento del día').click()
  await page.locator('.menu label').filter({ hasText: 'Desayuno' }).click()
  await count(2)
  await page.locator('.menu label').filter({ hasText: 'Cena' }).click()
  await count(4)
  await page.keyboard.press('Escape')
  await page.locator('.open').first().click()
  await page.locator('.ingredient').first().click()
  assert.ok(await page.locator('.ingredient input').first().isChecked())
  await btn('Cerrar').click()
  const url = process.env.REAL_RECIPE || 'https://www.directoalpaladar.com/receta'
  if (!process.env.REAL_RECIPE)
    await page.route('**/_import', (route) =>
      route.fulfill({
        json: [
          JSON.stringify({
            '@type': 'Recipe',
            name: 'Hummus',
            recipeIngredient: ['Garbanzos', 'Comino'],
            recipeInstructions: ['Tritura.'],
          }),
        ],
      }),
    )
  await page.goto(base + '?text=' + encodeURIComponent('Compartido ' + url))
  await btn('Usar en este navegador').click()
  assert.equal(await page.locator('input[type=url]').inputValue(), url)
  await btn('Importar').click()
  await page.getByText('Revisa las cantidades', { exact: false }).waitFor({ timeout: 18000 })
  await page.locator('dialog').getByText('Comida', { exact: true }).click()
  await page.locator('dialog').getByText('Cena', { exact: true }).click()
  await btn('Guardar receta').click()
  await page.reload()
  await btn('Usar en este navegador').click()
  await page.getByRole('searchbox').fill('hummus')
  await count(1)
  await page.locator('.open').first().click()
  assert.ok((await page.locator('dialog .ingredient').count()) >= 2)
  await btn('Editar').click()
  await page.getByLabel('Nombre', { exact: true }).fill('Hummus casero')
  await btn('Guardar receta').click()
  await page.getByText('Hummus casero', { exact: true }).waitFor()
  await page.setViewportSize({ width: 1366, height: 900 })
  await page.reload()
  await btn('Usar en este navegador').click()
  await page.getByText('Hummus casero', { exact: true }).waitFor()
  await count(6)
  await page.getByRole('searchbox').fill('hummus')
  await count(1)
  await page.getByLabel('Añadir receta').click()
  await page.getByText('Importar receta en JSON', { exact: true }).click()
  const json = page.getByLabel('JSON de la receta')
  await json.fill('{"title":"Borrador"')
  await btn('Rellenar desde JSON').click()
  await page.getByText('El JSON tiene un error de sintaxis.', { exact: false }).waitFor()
  const name = page.getByLabel('Nombre', { exact: true })
  assert.equal(await name.inputValue(), '')
  await json.fill('{"title":"Probar JSON","steps":["Finalmente, sirve."]}')
  await btn('Rellenar desde JSON').click()
  assert.equal(await name.inputValue(), 'Probar JSON')
  assert.equal(
    await page.getByPlaceholder('Un paso por línea', { exact: true }).inputValue(),
    'Finalmente, sirve.',
  )
  await page.getByLabel('Abrir archivo JSON').setInputFiles({
    name: 'receta.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({
        title: 'Arroz de archivo',
        ingredients: ['200 g de arroz'],
        spices: ['Sal'],
        category: 'Arroces',
        meals: ['Cena'],
        minutes: 20,
      }),
    ),
  })
  await page.waitForFunction(
    () => document.querySelector('input[placeholder="Nombre del plato"]').value === 'Arroz de archivo',
  )
  await btn('Guardar receta').click()
  await page.getByRole('searchbox').fill('Arroz de archivo')
  await page.getByText('Arroz de archivo', { exact: true }).waitFor()
  await count(1)
  assert.deepEqual(errors, [])
  console.log('Catálogo, semana, favoritas, detalle, captura, edición y persistencia correctos.')
} finally {
  await browser.close()
}
