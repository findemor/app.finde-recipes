import { useEffect, useState } from 'react'
import { Cloud, LockKeyhole, MonitorSmartphone } from 'lucide-react'
import type { Library } from './model'
import { type Drive, initialBook, migrateLocal, signIn } from './storage'
import { LegalLink } from './LegalLink'

const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID
export type Session = { drive?: Drive; library: Library }

export function Login({
  enter,
  message,
  shared,
}: {
  enter: (session: Session) => void
  message: string
  shared: boolean
}) {
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(message)
  useEffect(() => {
    if (!clientId) return
    if (window.google?.accounts?.oauth2) {
      setReady(true)
      return
    }
    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    script.async = true
    script.onload = () => setReady(true)
    script.onerror = () =>
      setError('No se pudo cargar Google. Comprueba la conexión y vuelve a cargar la página.')
    document.head.append(script)
    return () => script.remove()
  }, [])

  async function login(online: boolean) {
    if (busy) return
    setBusy(true)
    setError('')
    let drive: Drive | undefined
    try {
      if (online) {
        drive = await signIn(clientId)
        const library = await drive.read()
        if (drive.expired) throw Error()
        enter({ drive, library })
      } else {
        await migrateLocal()
        enter({ library: initialBook() })
      }
    } catch {
      drive?.close()
      setError(
        online
          ? 'No se ha abierto tu recetario. Comprueba las ventanas emergentes y el permiso de Drive y vuelve a intentarlo.'
          : 'No se ha podido abrir el recetario local. Comprueba los permisos de almacenamiento del navegador.',
      )
      setBusy(false)
    }
  }
  return (
    <main className="welcome">
      <section className="login">
        <div className="welcomePhoto" aria-hidden="true" />
        <div className="access">
          <h1>
            <img src="./aguacate.svg" alt="" />
            Recetario
          </h1>
          <p>
            {shared
              ? 'Elige dónde guardar la receta que has compartido.'
              : 'Un cuaderno digital para guardar tus recetas y organizar la semana. Proyecto personal de prueba, sin fines comerciales.'}
          </p>
          {error && <p role="alert">{error}</p>}
          <button className="green" disabled={!ready || busy} onClick={() => login(true)}>
            <Cloud />
            Continuar con Google
          </button>
          {clientId ? (
            <small>
              <LockKeyhole />
              Recetario solo lee y guarda tus fichas en su carpeta privada de Google Drive.
            </small>
          ) : (
            <small>El acceso con Google está pendiente de configuración.</small>
          )}
          <button className="soft" disabled={busy} onClick={() => login(false)}>
            <MonitorSmartphone />
            Usar en este navegador
          </button>
          <small>Las recetas locales son visibles para quien use este perfil del navegador.</small>
          <LegalLink />
        </div>
      </section>
    </main>
  )
}
