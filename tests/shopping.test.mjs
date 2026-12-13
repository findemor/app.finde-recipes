import test from 'node:test'
import assert from 'node:assert/strict'
import { combineLines } from '../src/shopping.ts'

test('Suma pesos, volúmenes, cucharadas y fracciones compatibles', () => {
  assert.deepEqual(
    combineLines([
      '125 g de harina',
      '0,5 kg de harina',
      '150ml de leche',
      '1/2 l de leche',
      '1 huevo',
      '2 huevos',
      '½ limón',
      '½ limón',
      '1 cucharada de aceite',
      '2 cucharadas de aceite',
    ]),
    ['625 g de harina', '650 ml de leche', '3 huevos', '1 limón', '3 cucharadas de aceite'],
  )
})

test('Agrupa repetidos sin perder medidas ambiguas ni mezclar unidades', () => {
  assert.deepEqual(
    combineLines([
      'Sal',
      ' sal ',
      '1 pizca de sal',
      '2 cucharadas de harina',
      '30 g de harina',
      '1 manojo de espárragos',
      '1 manojo de espárragos',
      ' ',
    ]),
    ['Sal', '1 pizca de sal', '2 cucharadas de harina', '30 g de harina', '1 manojo de espárragos × 2'],
  )
  assert.deepEqual(combineLines([]), [])
})
