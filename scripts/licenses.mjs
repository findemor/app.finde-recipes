import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

// Keep the full copyright and license texts shipped with each bundled component.
const bundled = [
  'react',
  'react-dom',
  'scheduler',
  'entities',
  'lucide-react',
  '@fontsource-variable/dm-sans',
  '@fontsource-variable/fraunces',
]
const notices = new Map()
for (const name of bundled) {
  const dir = resolve('node_modules', name)
  const { version } = JSON.parse(readFileSync(resolve(dir, 'package.json'), 'utf8'))
  const license = readFileSync(resolve(dir, 'LICENSE'), 'utf8').trim().replaceAll('\r\n', '\n')
  if (!notices.has(license)) notices.set(license, [])
  notices.get(license).push(name + ' ' + version)
}
const sections = ['Recetario · Licencias de componentes de terceros']
for (const [license, names] of notices) {
  sections.push(names.join(' · ') + '\n' + '='.repeat(60) + '\n\n' + license)
}
writeFileSync('public/licencias.txt', sections.join('\n\n') + '\n')
