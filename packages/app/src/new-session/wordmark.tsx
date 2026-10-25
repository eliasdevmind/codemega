import { Wordmark } from "@opencode/ui/wordmark"
import { useLanguage } from "@/runtime/i18n/language"
import "./wordmark.css"

// Codemega: o logotipo em degradê com uma frase de boas-vindas, no lugar da marca d'água apagada.
export function NewSessionWordmark() {
  const language = useLanguage()

  return (
    <div data-component="new-session-wordmark" class="pointer-events-none mx-auto flex w-full max-w-[720px] flex-col items-center">
      <div data-slot="wordmark-reveal" class="relative mx-auto w-3/5 text-v2-text-text-contrast">
        <Wordmark muted={false} class="block aspect-[720/129] w-full" />
        <Wordmark muted={false} class="wordmark-shimmer absolute inset-0 aspect-[720/129] w-full" />
      </div>
      <p class="mt-4 text-center text-14-regular text-v2-text-text-muted">{language.t("newSession.welcome")}</p>
    </div>
  )
}
