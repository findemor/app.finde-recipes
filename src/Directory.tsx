import { ArrowUpRight, Leaf, Utensils } from 'lucide-react'
import { general, vegetarian } from '../sites.mjs'
import { fold } from './model'

const groups = [
  { title: 'Vegetarianas y veganas', icon: Leaf, sites: vegetarian },
  { title: 'Generales', icon: Utensils, sites: general },
]

export function Directory({ query }: { query: string }) {
  const terms = fold(query).trim().split(/\s+/)
  const results = groups.map((group) => ({
    ...group,
    sites: group.sites.filter((site) => {
      const fields = fold(
        [group.title, site.name, site.url, site.english ? 'inglés' : 'español'].join(' '),
      )
      return terms.every((term) => fields.includes(term))
    }),
  }))
  return (
    <div className="directory">
      <p>
        Abre una web, elige una receta y pega su enlace en <strong>Añadir receta</strong>. La importación
        depende del formato de cada página.
      </p>
      {results.every((group) => !group.sites.length) && (
        <p role="status">No hay webs que coincidan con tu búsqueda.</p>
      )}
      {results.map(
        ({ title, icon: Icon, sites }) =>
          sites.length > 0 && (
            <section key={title} aria-label={title}>
              <h2>
                <Icon />
                {title}
                <span>{sites.length}</span>
              </h2>
              <ul>
                {sites.map((site) => (
                  <li key={site.url}>
                    <a href={site.url} target="_blank" rel="noopener noreferrer">
                      <span>
                        {site.name}
                        <small>
                          {new URL(site.url).hostname.replace(/^www\./, '')} ·{' '}
                          {site.english ? 'Inglés' : 'Español'}
                        </small>
                      </span>
                      <ArrowUpRight aria-hidden="true" />
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          ),
      )}
    </div>
  )
}
