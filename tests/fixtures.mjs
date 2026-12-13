import { empty } from '../src/model.ts'

// Only Playwright's temporary browser profiles need data for filters and shopping lists.
export async function seedBrowser(page) {
  const oil = '2 cucharadas de aceite de oliva'
  const lemon = '½ limón'
  const records = [
    ['Legumbres', ['Comida', 'Cena'], [oil, lemon]],
    ['Pasta', ['Comida'], [oil]],
    ['Huevos', ['Desayuno', 'Cena'], [lemon]],
    ['Verduras', ['Cena'], ['Calabacín']],
    ['Dulces', ['Desayuno'], ['Harina']],
  ].map(([category, meals, ingredients], index) => ({
    ...empty(),
    title: 'Ficha ' + index,
    category,
    meals,
    ingredients,
    spices: index === 1 ? ['Albahaca fresca', 'Sal'] : ['Sal'],
    steps: ['Preparar'],
    favorite: index < 3,
    week: index === 1 || index === 2,
  }))
  await page.evaluate((data) => localStorage.setItem('recetario.v1', JSON.stringify(data)), records)
}
