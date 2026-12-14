import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import {
  categories,
  empty,
  readBook,
  clearWeek,
  filterBook,
  pending,
  readLibrary,
  saveWeek,
  replaceWeek,
  mergeLibrary,
} from '../src/model.ts'
import { concise, shared, fromJson, fromScripts, fromText } from '../src/extract.ts'
import { approved, scripts } from '../importer.mjs'
import { Drive, DriveConflict } from '../src/storage.ts'

test('El catálogo acepta las copias anteriores sin reactivar categorías retiradas', () => {
  const recipes = ['Carnes', 'Pescados'].map((category) => ({
    ...empty(),
    category,
    title: 'Mi receta',
    week: true,
  }))
  const migrated = readBook(JSON.stringify(recipes))
  assert.deepEqual(
    migrated,
    recipes.map((r) => ({ ...r, category: 'Otros' })),
  )
  assert.deepEqual(categories, [
    'Legumbres',
    'Pasta',
    'Verduras',
    'Arroces',
    'Huevos',
    'Dulces',
    'Otros',
  ])
  for (const [title, category] of [
    ['Crema de calabaza', 'Verduras'],
    ['Arroz', 'Arroces'],
    ['Tortilla', 'Huevos'],
    ['Brownie', 'Dulces'],
  ])
    assert.equal(fromText(title).category, category)
})

test('Cerrar la sesión inutiliza la instancia de Drive y no serializa el token', async (t) => {
  const drive = new Drive('simulated-token')
  assert.ok(!JSON.stringify(drive).includes('simulated-token'))
  const requests = t.mock.method(globalThis, 'fetch')
  drive.close()
  await assert.rejects(drive.read(), /caducado/)
  await assert.rejects(drive.save({ recipes: [], weeks: [] }), /caducado/)
  assert.equal(requests.mock.callCount(), 0)
})

test('Compartir en Android admite la URL sola o dentro del texto', () => {
  const target = { title: '', source: 'https://example.com/r', text: '' }
  assert.deepEqual(shared('?url=https%3A%2F%2Fexample.com%2Fr'), target)
  assert.deepEqual(shared('?text=Prueba+https%3A%2F%2Fexample.com%2Fr'), target)
  assert.equal(shared('?url=javascript:alert(1)'), null)
})
test('Importación de secciones, foto, tiempo y especias', () => {
  const html =
    '<script type="application/ld+json">{"@graph":[{"@type":["Recipe"],"name":"Garbanzos","image":[{"url":"/a.jpg"}],"totalTime":"P0DT1H5M","recipeIngredient":["1count Cebolla","100g Garbanzos","Comino"],"recipeInstructions":[{"@type":"HowToSection","itemListElement":[{"text":"<b>Cuece</b> 20 min."}]}]}]}</script>'
  const result = fromScripts(scripts(html), 'https://example.com/r')
  assert.deepEqual(result, {
    title: 'Garbanzos',
    photo: 'https://example.com/a.jpg',
    category: 'Legumbres',
    minutes: 65,
    ingredients: ['1 Cebolla', '100 g Garbanzos'],
    spices: ['Comino'],
    steps: ['Cuece 20 min.'],
  })
})
test('Texto y resumen conservan tiempos y temperaturas', () => {
  const r = fromText(
    'Guiso\nIngredientes:\n- 2 patatas\nSal\nPimentón\nElaboración\n1. Finalmente, hornea a 180 °C durante 20 minutos. ¡Que aproveche!',
  )
  assert.deepEqual(r.spices, ['Sal', 'Pimentón'])
  assert.deepEqual(concise(r.steps), ['Hornea a 180 °C durante 20 minutos.'])
})
test('El importador limita los destinos y quita los parámetros', () => {
  for (const bad of [
    'http://www.directoalpaladar.com/',
    'https://example.org',
    'https://www.directoalpaladar.com.ejemplo.com',
    'https://user@directoalpaladar.com',
    'https://directoalpaladar.com:1234/',
  ])
    assert.throws(() => approved(bad))
  assert.equal(
    approved('https://www.bonviveur.es/receta?ref=123#receta').href,
    'https://www.bonviveur.es/receta',
  )
})
test('Filtros combinados y semana independiente de las favoritas', () => {
  const r = {
    ...empty(),
    title: 'Calabacín',
    category: 'Verduras',
    week: true,
    favorite: true,
    meals: ['Comida', 'Cena'],
    spices: ['Eneldo'],
  }
  assert.equal(
    filterBook([r], 'calabacin eneldo', ['Pasta', 'Verduras'], ['Cena', 'Desayuno']).length,
    1,
  )
  assert.equal(filterBook([r], '', ['Pasta'], []).length, 0)
  assert.equal(filterBook([r], '', [], ['Otro']).length, 0)
  assert.deepEqual(clearWeek([r]), [{ ...r, week: false }])
  assert.equal(pending(r), true)
})
test('Importar una ficha JSON valida el formato y conserva la clasificación y los pasos', () => {
  const { id, favorite, week, ...fields } = {
    ...empty(),
    title: 'Arroz con verduras',
    category: 'Arroces',
    meals: ['Cena'],
    minutes: 25,
    ingredients: ['200 g de arroz'],
    spices: ['1 pizca de sal'],
    steps: ['Finalmente, sirve.'],
    source: 'https://example.com/arroz',
  }
  assert.deepEqual(fromJson(JSON.stringify({ ...fields, id, favorite, week })), fields)
  assert.deepEqual(fromJson('\uFEFF{"title":" Tostada ","spices":[]}'), {
    title: 'Tostada',
    spices: [],
  })
  for (const [invalid, error] of [
    ['{"title":', /sintaxis/],
    ['[]', /una sola receta/],
    ['{"title":" "}', /title/],
    ['{"title":"Arroz","steps":[1]}', /steps/],
    ['{"title":"Arroz","meals":["Lunch"]}', /meals/],
    ['{"title":"Arroz","category":"Otro"}', /category/],
    ['{"title":"Arroz","minutes":"30"}', /minutes/],
    ['{"title":"Arroz","photo":"javascript:alert(1)"}', /photo/],
  ]) {
    assert.throws(() => fromJson(invalid), error)
  }
})

test('Copia de seguridad valida identificadores y enlaces', () => {
  const r = { ...empty(), title: 'Ejemplo' }
  assert.deepEqual(readBook(JSON.stringify([r])), [r])
  for (const data of [
    [r, r],
    [{ ...r, photo: 'javascript:1' }],
    [{ ...r, source: 'data:text/html,test' }],
    {},
  ])
    assert.throws(() => readBook(JSON.stringify(data)))
})
test('Semanas independientes, restauración de recetas y copias anteriores', () => {
  const dish = { ...empty(), title: 'Risotto', week: true, ingredients: ['Arroz'] }
  const other = { ...empty(), title: 'Huevos', week: false }
  const week = saveWeek('  Mis cenas  ', [dish, other])
  dish.ingredients.push('Setas')
  assert.equal(week.name, 'Mis cenas')
  assert.deepEqual(week.recipes[0].ingredients, ['Arroz'])
  const current = [
    { ...dish, week: false, favorite: true },
    { ...other, week: true },
  ]
  const replaced = replaceWeek(current, week)
  assert.deepEqual(replaced, [{ ...dish, favorite: true }, other])
  assert.deepEqual(replaceWeek([other], week)[1].ingredients, ['Arroz'])
  const old = readLibrary(JSON.stringify(current))
  assert.deepEqual(old, { recipes: current, weeks: [] })
  const library = { recipes: current, weeks: [week] }
  assert.deepEqual(readLibrary(JSON.stringify(library)), library)
  assert.deepEqual(mergeLibrary(old, library), library)
  assert.deepEqual(mergeLibrary(library, library), library)
  assert.throws(() => saveWeek('   ', [dish]))
  assert.throws(() => saveWeek('Vacía', [other]))
  for (const weeks of [
    [week, week],
    [{ ...week, recipes: [] }],
    [{ ...week, recipes: [{ ...dish, photo: 'javascript:1' }] }],
  ])
    assert.throws(() => readLibrary(JSON.stringify({ recipes: [], weeks })))
})
test('Drive admite altas consecutivas aunque el índice se retrase o cambie la versión', async (t) => {
  const drive = new Drive('simulated-token')
  let raw
  let writes = 0
  let downloads = 0
  t.mock.method(globalThis, 'fetch', async (url, opts) => {
    if (opts.method === 'POST' || opts.method === 'PATCH') {
      assert.equal(opts.method, writes === 0 ? 'POST' : 'PATCH')
      raw = writes === 0 ? opts.body.split('\r\n\r\n')[2].split('\r\n')[0] : opts.body
      writes++
      return Response.json({ id: 'a', version: String(writes * 2) })
    }
    if (url.endsWith('alt=media')) {
      downloads++
      return new Response(raw)
    }
    if (writes < 2) return Response.json({ files: [] })
    const sha256Checksum = createHash('sha256').update(raw).digest('hex')
    return Response.json({ files: [{ id: 'a', version: String(writes * 2 + 1), sha256Checksum }] })
  })
  const book = await drive.read()
  for (const title of ['Café', 'Tortilla', 'Sopa']) {
    book.recipes.push({ ...empty(), title })
    await drive.save(book)
  }
  assert.equal(writes, 3)
  assert.equal(downloads, 1)
  assert.deepEqual(JSON.parse(raw), book)
})
test('Drive separa sesiones, crea en appDataFolder y detecta cambios previos', async (t) => {
  const recipes = [{ ...empty(), title: 'Privada', week: true }]
  const list = { recipes, weeks: [saveWeek('Semana de prueba', recipes)] }
  let version = 0
  t.mock.method(globalThis, 'fetch', async (url, opts) => {
    assert.ok(url.startsWith('https://www.googleapis.com/'))
    const mine = opts.headers.Authorization === 'Bearer a'
    if (opts.method === 'POST') {
      assert.ok(mine)
      assert.match(opts.body, /appDataFolder/)
      assert.match(opts.body, /Semana de prueba/)
      version++
      return Response.json({ id: 'privada', version: String(version) })
    }
    assert.equal(opts.method, undefined)
    if (url.endsWith('alt=media')) {
      assert.ok(mine)
      return Response.json(version === 1 ? list : { ...list, weeks: [] })
    }
    return Response.json({ files: mine && version ? [{ id: 'privada', version: String(version) }] : [] })
  })
  const a = new Drive('a'),
    b = new Drive('b')
  assert.deepEqual(await a.read(), { recipes: [], weeks: [] })
  await a.save(list)
  assert.deepEqual(await b.read(), { recipes: [], weeks: [] })
  assert.deepEqual(await a.read(), list)
  version++
  const remote = await a.folderFile()
  assert.deepEqual(JSON.parse(await remote.data.text()), { ...list, weeks: [] })
  assert.equal(await b.folderFile(), null)
  await assert.rejects(a.save({ recipes: [], weeks: [] }), DriveConflict)
})
