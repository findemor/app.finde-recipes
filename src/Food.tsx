import { LayoutGrid } from 'lucide-react'
const icons = [
  <g fill="#e1a15e" stroke="#996436">
    <path d="M12 5Q15 1 19 3C25 6 22 14 17 14Q10 14 12 5Z" />
    <path d="M14 7Q15 10 18 9" />
    <path fill="#f3c985" d="M3 9Q9 6 12 12C16 20 9 23 5 20Q1 19 3 9Z" />
    <path d="M6 13Q6 16 9 16" />
  </g>,
  <g fill="#f7c958" stroke="#b37a1a">
    <path d="M10 10 3 5 2 7 3 9 2 11 3 13 2 15 3 18 10 14M14 10 21 5 22 7 21 9 22 11 21 13 22 15 21 18 14 14" />
    <path d="M6 11 10 12M18 11 14 12" />
    <rect x="10" y="9" width="4" height="6" rx="1.5" />
  </g>,
  <g stroke="#43824c" fill="#77ac5a">
    <path d="M12 11 14 19 10 22 7 14Z" />
    <path d="M7 15C1 17 0 9 4 8Q3 3 9 4C13-2 20 3 19 7Q25 9 21 14Q17 18 13 14Q10 17 7 15Z" />
    <path fill="none" d="M8 9Q11 5 15 8" />
  </g>,
  <g stroke="#b58746" fill="#fff7d4">
    <path d="M3 12Q3 7 7 7Q9 2 13 5Q17 4 18 8Q21 8 21 12Z" />
    <path fill="#e7a969" d="M2 12H22Q21 22 12 21Q3 21 2 12Z" />
    <path d="M8 10 9 9M12 7 13 8M15 10 16 9" />
  </g>,
  <g>
    <path fill="#fff9e7" stroke="#b48b5e" d="M5 10Q9-1 16 4Q22 9 20 17Q18 22 10 21Q0 20 5 10Z" />
    <circle cx="12" cy="14" r="4.3" fill="#ffb434" />
  </g>,
  <g stroke="#a86453" fill="#efb2ab">
    <path d="M3 10H21L19 21H5Z" />
    <path fill="#ffdfc8" d="M2 11Q1 7 6 7Q5 3 11 4Q18 3 18 7Q23 7 22 11Z" />
    <circle cx="12" cy="4" r="2.4" fill="#de6953" />
    <path d="M8 14 9 18M15 14 14 18" />
  </g>,
  <g fill="#769478">
    {[5, 12, 19].map((x) => (
      <circle key={x} cx={x} cy="12" r="2" />
    ))}
  </g>,
]
export function Food({ index }: { index: number }) {
  return index === -1 ? (
    <LayoutGrid />
  ) : (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      strokeWidth="1.25"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {icons[index]}
    </svg>
  )
}
