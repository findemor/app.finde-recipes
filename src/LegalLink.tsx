import { ExternalLink } from 'lucide-react'

export function LegalLink() {
  return (
    <a className="legalLink" href="./aviso-legal.html" target="_blank" rel="noopener noreferrer">
      Aviso legal y privacidad <ExternalLink aria-hidden="true" />
    </a>
  )
}
