import { createUniqueId, type ComponentProps } from "solid-js"

// Codemega: o "C" com a estrela e o nome, no degradê roxo→ciano do ícone (codemega/marca/gerar_icones.py).
export function Wordmark(
  props: Pick<ComponentProps<"svg">, "class"> & { fade?: boolean; muted?: boolean; outline?: boolean },
) {
  const gradient = createUniqueId()

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 720 129"
      fill="none"
      classList={{ [props.class ?? ""]: !!props.class }}
    >
      <defs>
        <linearGradient id={gradient} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#a78bfa" />
          <stop offset="1" stop-color="#22d3ee" />
        </linearGradient>
      </defs>
      <g opacity={props.muted === false ? 1 : 0.9}>
        <path
          d="M72.3 41.7A35.5 35.5 0 1 0 72.3 87.2"
          stroke={`url(#${gradient})`}
          stroke-width="20.6"
          stroke-linecap="round"
        />
        <path d="M89.6 52.2L92.8 61.3L101.9 64.5L92.8 67.7L89.6 76.8L86.4 67.7L77.3 64.5L86.4 61.3Z" fill="#ffe9a0" />
        <text
          x="125"
          y="97"
          font-size="95"
          font-weight="800"
          font-family="system-ui, 'Segoe UI', sans-serif"
          textLength="590"
          lengthAdjust="spacingAndGlyphs"
          fill={props.outline ? "none" : "currentColor"}
          stroke={props.outline ? "currentColor" : undefined}
          stroke-width={props.outline ? 1 : undefined}
        >
          codemega
        </text>
      </g>
    </svg>
  )
}
