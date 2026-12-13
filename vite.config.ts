import { defineConfig, loadEnv } from 'vite'
import { collect } from './importer.mjs'
import type { Connect } from 'vite'

function attach(server: { middlewares: Connect.Server }) {
  server.middlewares.use('/_import', async (req, res) => {
    if (
      req.method !== 'POST' ||
      req.headers['content-type'] !== 'application/json' ||
      !['http://localhost:', 'http://127.0.0.1:'].some(
        (prefix) => req.headers.origin === prefix + req.socket.localPort,
      ) ||
      Number(req.headers['content-length'] ?? Infinity) > 4096
    ) {
      res.writeHead(403).end()
      return
    }
    try {
      let body = ''
      for await (const part of req) body += part
      const scripts = await collect(JSON.parse(body).url)
      res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(scripts))
    } catch {
      res.writeHead(422).end()
    }
  })
}
export default defineConfig(({ mode, command }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const client = env.VITE_GOOGLE_CLIENT_ID?.trim() || ''
  const importer = env.VITE_IMPORT_URL?.trim() || ''
  if (client && !/^\d+(?:-[a-z0-9]+)?\.apps\.googleusercontent\.com$/.test(client))
    throw Error('VITE_GOOGLE_CLIENT_ID debe contener únicamente el ID público del cliente web.')
  if (importer && !/^https:\/\/[a-z0-9.-]+\/?$/i.test(importer))
    throw Error(
      'VITE_IMPORT_URL debe ser el origen HTTPS del importador, sin credenciales ni parámetros.',
    )
  const policy = [
    "default-src 'self'",
    "base-uri 'none'",
    "object-src 'none'",
    "form-action 'none'",
    "script-src 'self' https://accounts.google.com/gsi/client",
    'frame-src https://accounts.google.com/gsi/',
    "style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style",
    "img-src 'self' https: data:",
    "connect-src 'self' https://accounts.google.com/gsi/ https://www.googleapis.com " +
      importer +
      (command === 'serve' ? ' ws://localhost:* ws://127.0.0.1:*' : ''),
  ].join('; ')
  const headers = { 'Cross-Origin-Opener-Policy': 'same-origin-allow-popups', 'X-Frame-Options': 'DENY' }
  return {
    base: './',
    server: { headers },
    preview: { headers },
    envPrefix: [],
    define: {
      'import.meta.env.VITE_GOOGLE_CLIENT_ID': JSON.stringify(client),
      'import.meta.env.VITE_IMPORT_URL': JSON.stringify(importer),
    },
    plugins: [
      { name: 'import-local', configureServer: attach, configurePreviewServer: attach },
      {
        name: 'recetario-csp',
        transformIndexHtml() {
          return [
            {
              tag: 'meta',
              attrs: { 'http-equiv': 'Content-Security-Policy', content: policy },
              injectTo: 'head-prepend',
            },
          ]
        },
      },
    ],
  }
})
