import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { seedBrowser } from './fixtures.mjs'

const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome' })
try {
  for (const width of [360, 1280]) {
    const page = await browser.newPage({
      viewport: { width, height: 800 },
      isMobile: width < 600,
      hasTouch: width < 600,
    })
    page.setDefaultTimeout(4500)
    const errors = []
    page.on('pageerror', (e) => errors.push(String(e)))
    const button = (name) => page.getByRole('button', { name, exact: true })
    const dialog = page.getByRole('dialog')
    const open = async (name) => {
      await page.getByRole('button', { name: /^Semanas guardadas/ }).click()
      await dialog.locator('button.savedRow').filter({ hasText: name }).click()
    }
    const enter = async () => {
      await button('Usar en este navegador').click()
      await page.locator('nav button').nth(1).click()
    }
    const cards = page.locator('article')
    const ingredient = page.getByLabel('Filtrar por ingrediente principal')
    const moment = page.getByLabel('Filtrar por momento del día')
    const name = dialog.getByLabel('Nombre de la semana')
    const fits = async () =>
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    await page.goto(process.env.APP_URL || 'http://localhost:5173/')
    await seedBrowser(page)
    await enter()
    assert.equal(await cards.count(), 2)
    assert.equal(await page.locator('.filter[open]').count(), 0)
    await ingredient.click()
    await page.getByLabel('Pasta', { exact: true }).click()
    assert.equal(await cards.count(), 1)
    await page.getByLabel('Huevos', { exact: true }).click()
    assert.equal(await cards.count(), 2)
    await moment.click()
    assert.equal(await page.locator('.filter[open]').count(), 1)
    await page.getByLabel('Comida', { exact: true }).click()
    assert.equal(await cards.count(), 1)
    await page.keyboard.press('Escape')
    await fits()
    await button('Guardar semana').click()
    await name.fill('   ')
    assert.ok(await button('Guardar').isDisabled())
    await name.fill('Verano')
    await button('Guardar').click()
    await dialog.waitFor({ state: 'hidden' })
    await page.reload()
    await enter()
    await button('Quitar de Mi semana').first().click()
    assert.equal(await cards.count(), 1)
    await button('Guardar semana').click()
    await name.fill('Otra semana')
    await button('Guardar').click()
    await open('Verano')
    assert.equal(await dialog.locator('li').count(), 2)
    await button('Cambiar nombre').click()
    await name.fill('Primavera')
    await button('Guardar nombre').click()
    await open('Primavera')
    await fits()
    await button('Reemplazar Mi semana').click()
    assert.equal(await cards.count(), 2)
    const shopping = page.getByRole('region', { name: 'Lista de la compra' })
    await shopping.getByText('Albahaca fresca', { exact: true }).waitFor()
    await button('Deshacer').click()
    assert.equal(await cards.count(), 1)
    assert.equal(await shopping.getByText('Albahaca fresca').count(), 0)
    await button('Vaciar semana').click()
    assert.ok(await button('Guardar semana').isDisabled())
    await open('Primavera')
    await button('Reemplazar Mi semana').click()
    await button('Quitar de Mi semana').last().click()
    await open('Primavera')
    assert.equal(await dialog.locator('li').count(), 2)
    await button('Eliminar semana').click()
    await button('Cancelar').click()
    await button('Eliminar semana').click()
    await button('Confirmar eliminación').click()
    await dialog.waitFor({ state: 'hidden' })
    await page.reload()
    await enter()
    assert.equal(await cards.count(), 1)
    await page.getByRole('button', { name: /^Semanas guardadas/ }).click()
    assert.equal(await dialog.locator('.savedRow').count(), 1)
    await dialog.getByText('Otra semana').waitFor()
    assert.deepEqual(errors, [])
    await page.close()
  }
  console.log('Filtros y semanas guardadas en móvil y escritorio correctos.')
} finally {
  await browser.close()
}
