import { useState } from 'react'
import { ShoppingBasket } from 'lucide-react'
import type { Recipe } from './model'
import { combineLines } from './shopping'

export function ShoppingList({ recipes, visible }: { recipes: Recipe[]; visible: boolean }) {
  const [checked, setChecked] = useState<string[]>([])
  if (!visible) return null
  const missing = recipes.filter((r) => !r.ingredients.length && !r.spices.length)
  const groups = [
    { title: 'Ingredientes', lines: combineLines(recipes.flatMap((r) => r.ingredients)) },
    { title: 'Especias y condimentos', lines: combineLines(recipes.flatMap((r) => r.spices)) },
  ]
  return (
    <section className="shopping" aria-labelledby="shopping-title">
      <h2 id="shopping-title">
        <ShoppingBasket />
        Lista de la compra
      </h2>
      <p>
        {recipes.length === 1
          ? 'Para la receta de esta semana'
          : 'Para las ' + recipes.length + ' recetas de esta semana'}
      </p>
      {missing.length > 0 && (
        <p className="missing">Faltan los ingredientes de {missing.map((r) => r.title).join(', ')}.</p>
      )}
      <div className="shoppingGroups">
        {groups.map(({ title, lines }) => (
          <section key={title} aria-label={title}>
            <h3>{title}</h3>
            {!lines.length && (
              <p>
                {title === 'Ingredientes' ? 'Sin ingredientes indicados.' : 'Sin especias indicadas.'}
              </p>
            )}
            {lines.map((line) => {
              const id = title + ':' + line
              return (
                <label className="ingredient" key={id}>
                  <input
                    type="checkbox"
                    checked={checked.includes(id)}
                    onChange={() =>
                      setChecked((before) =>
                        before.includes(id) ? before.filter((x) => x !== id) : [...before, id],
                      )
                    }
                  />
                  <span>{line}</span>
                </label>
              )
            })}
          </section>
        ))}
      </div>
    </section>
  )
}
