import assert from 'node:assert/strict'
import test from 'node:test'
import { general, vegetarian } from '../sites.mjs'
import { approved, scripts } from '../importer.mjs'
import { fromScripts } from '../src/extract.ts'

test('Cada enlace del directorio está permitido y las rutas de ABC se limitan al recetario', () => {
  const sites = [...vegetarian, ...general]
  assert.equal(new Set(sites.map((s) => s.url)).size, sites.length)
  for (const site of sites) assert.equal(approved(site.url).href, site.url)
  assert.throws(() => approved('https://www.abc.es/otra-seccion/'))
  assert.throws(() => approved('https://recetasveganas.net.ejemplo.org/'))
  assert.equal(approved('https://www.recetasgratis.net/receta').pathname, '/receta')
})

test('Love and Lemons y Recetas de Escándalo usan scripts sin comillas', () => {
  const blocks = scripts(
    '<script type=application/ld+json class=demo>{"@type":"Recipe","name":"Lentil soup","recipeIngredient":["Lentils","Cumin","Black pepper"],"recipeInstructions":[{"text":"Simmer."}]}</script>',
  )
  const r = fromScripts(blocks, 'https://www.loveandlemons.com/')
  assert.deepEqual(r.ingredients, ['Lentils'])
  assert.deepEqual(r.spices, ['Cumin', 'Black pepper'])
  assert.equal(r.category, 'Legumbres')
})

test('Delantal de Alces extrae microdatos, foto y cantidades', () => {
  const html =
    '<meta property="og:image" content="/falafel.jpg"><h1>Falafel</h1><ul><li itemprop="ingredients">300g de garbanzos</li><li itemprop="ingredients">Comino</li></ul><ol><li itemprop="recipeInstructions">Tritura <b>todo</b>.</li></ol>'
  const r = fromScripts(scripts(html, 'delantaldealces.com'), 'https://delantaldealces.com/')
  assert.deepEqual(r.ingredients, ['300 g de garbanzos'])
  assert.deepEqual(r.spices, ['Comino'])
  assert.equal(r.photo, 'https://delantaldealces.com/falafel.jpg')
  assert.equal(r.steps.length, 1)
  assert.deepEqual(scripts(html, 'example.com'), [])
})

test('Begin Vegan Begun conserva los pasos y excluye el pie del artículo', () => {
  const html =
    '<h1>Tofu</h1><h2>Ingredientes:</h2><ul><li>Tofu</li><li>Pimentón</li></ul><h2>Preparación:</h2><p>Corta.<br>Saltea.</p><p>¡Que aproveche!</p><p>También te gustará…</p>'
  const r = fromScripts(scripts(html, 'beginveganbegun.es'), 'https://beginveganbegun.es/')
  assert.deepEqual(r.steps, ['Corta.', 'Saltea.'])
  assert.deepEqual(r.spices, ['Pimentón'])
  assert.equal(r.category, 'Legumbres')
})

test('Mis Recetas Veganas separa líneas aunque el JSON-LD junte los ingredientes', () => {
  const html =
    '<script type="application/ld+json">{"@type":"Recipe","recipeIngredient":["TofuSal"]}</script><h1>Tofu</h1><h3>Ingredientes</h3><p>Tofu<br />Sal</p></div><div><h3>Paso a paso</h3><ol><li>Corta.</li><li>Sazona.</li></ol></div>'
  const r = fromScripts(scripts(html, 'recetasveganas.net'), 'https://recetasveganas.net/')
  assert.deepEqual(r.ingredients, ['Tofu'])
  assert.deepEqual(r.spices, ['Sal'])
  assert.deepEqual(r.steps, ['Corta.', 'Sazona.'])
})
