import { type ComponentProps } from "solid-js"

// Codemega: o "C" com a estrela (mesmo desenho do ícone, codemega/marca/gerar_icones.py).

export const Mark = (props: { class?: string }) => {
  return (
    <svg
      data-component="logo-mark"
      classList={{ [props.class ?? ""]: !!props.class }}
      viewBox="0 0 16 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        data-slot="logo-logo-mark-o"
        d="M11.2 6.5A5.5 5.5 0 1 0 11.2 13.5"
        stroke="var(--icon-strong-base)"
        stroke-width="3.2"
        stroke-linecap="round"
      />
      <path
        data-slot="logo-logo-mark-shadow"
        d="M13.9 8.1L14.4 9.5L15.8 10L14.4 10.5L13.9 11.9L13.4 10.5L12 10L13.4 9.5Z"
        fill="var(--icon-weak-base)"
      />
    </svg>
  )
}

export const Splash = (props: Pick<ComponentProps<"svg">, "ref" | "class">) => {
  return (
    <svg
      ref={props.ref}
      data-component="logo-splash"
      classList={{ [props.class ?? ""]: !!props.class }}
      viewBox="0 0 80 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M56 32.5A27.5 27.5 0 1 0 56 67.5"
        stroke="var(--icon-strong-base)"
        stroke-width="16"
        stroke-linecap="round"
      />
      <path d="M69.5 40.5L72 47.5L79 50L72 52.5L69.5 59.5L67 52.5L60 50L67 47.5Z" fill="var(--icon-base)" />
    </svg>
  )
}

export const Logo = (props: { class?: string }) => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 234 42"
      fill="none"
      classList={{ [props.class ?? ""]: !!props.class }}
    >
      <path
        d="M23.55 13.58A11.55 11.55 0 1 0 23.55 28.42"
        stroke="var(--icon-base)"
        stroke-width="6.7"
        stroke-linecap="round"
      />
      <path
        d="M29.2 17L30.25 19.95L33.2 21L30.25 22.05L29.2 25L28.15 22.05L25.2 21L28.15 19.95Z"
        fill="var(--icon-weak-base)"
      />
      <text
        x="40"
        y="32"
        font-size="31"
        font-weight="800"
        font-family="system-ui, 'Segoe UI', sans-serif"
        textLength="192"
        lengthAdjust="spacingAndGlyphs"
        fill="var(--icon-base)"
      >
        codemega
      </text>
    </svg>
  )
}
