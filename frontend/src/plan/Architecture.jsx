
export function FloorPatterns() {
  return <defs>
      <pattern id="tile" width="350" height="350" patternUnits="userSpaceOnUse">
        <rect width="350" height="350" fill="#e1ebf1" />
        <path d="M0 350V0H350" fill="none" stroke="#c5d4dd" strokeWidth="24" />
      </pattern>
      <pattern id="boards" width="1200" height="720" patternUnits="userSpaceOnUse">
        <rect width="1200" height="720" fill="#faf6ed" />
        <path d="M0 0H1200M0 240H1200M0 480H1200M100 0V240M500 240V480M900 480V720"
          stroke="#eee8de" strokeWidth="12" />
      </pattern>
      <pattern id="shaft" width="120" height="120" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <rect width="120" height="120" fill="#c6cfd3" /><path d="M0 0V120" stroke="#849099" strokeWidth="38" />
      </pattern>
    </defs>
}

export function Basin({ x, y, angle = 0 }) {
  return <g transform={`translate(${x} ${y}) rotate(${angle})`}>
    <rect x="-220" y="-300" rx="70" width="440" height="600" />
    <rect x="-130" y="-215" rx="65" width="285" height="430" />
    <path d="M-220 0H-30" strokeWidth="44" />
  </g>
}

export function Toilet({ x, y, angle = 0 }) {
  return <g transform={`translate(${x} ${y}) rotate(${angle})`}>
    <rect x="60" y="-193" width="595" height="386" rx="190" />
    <ellipse cx="424" cy="0" rx="163" ry="125" />
    <rect y="-222" width="180" height="444" rx="42" />
  </g>
}
