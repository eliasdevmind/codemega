// Codemega: lê as mensagens da sessão e responde "o que está acontecendo" para o painel Produção ao vivo.
import type { SessionMessageInfo } from "@opencode/client"
import { Option, Schema } from "effect"

type Assistant = Extract<SessionMessageInfo, { type: "assistant" }>

type ToolPart = Extract<Assistant["content"][number], { type: "tool" }>

/** Uma etapa do plano (a ferramenta todowrite). */
export interface PlanItem {
  /** O texto da etapa. */
  readonly content: string
  /** pending, in_progress, completed ou cancelled. */
  readonly status: string
}

/** Um passo do trabalho: uma chamada de ferramenta. */
export interface Step {
  /** Id da chamada. */
  readonly id: string
  /** Tipo do passo, para o ícone e a cor. */
  readonly kind: StepKind
  /** Nome da ferramenta. */
  readonly tool: string
  /** O que o passo mexe: caminho, comando, endereço ou busca. */
  readonly target: string
  /** running (em andamento), done (pronto) ou failed (falhou). */
  readonly status: "running" | "done" | "failed"
  /** Quando começou, em milissegundos. */
  readonly started: number
  /** Quando terminou, em milissegundos. */
  readonly ended?: number
}

/** O tipo de um passo. */
export type StepKind = "create" | "edit" | "read" | "search" | "run" | "web" | "plan" | "delegate" | "ask" | "other"

/** Um arquivo que a IA criou ou editou. */
export interface FileChange {
  /** Caminho como a ferramenta recebeu. */
  readonly path: string
  /** created (criado) ou edited (editado). */
  readonly change: "created" | "edited"
}

/** Um trecho de trabalho com o mesmo modelo. */
export interface ModelUse {
  /** provedor/modelo. */
  readonly model: string
  /** Quantas respostas usaram esse modelo seguidas. */
  readonly count: number
  /** Por que o modelo anterior foi trocado por este (tipo do erro, ex.: provider.free-limit). */
  readonly reason?: string
  /** Quando a troca aconteceu, em milissegundos. */
  readonly at: number
}

/** Uma imagem que a IA criou, editou, capturou ou recebeu de uma ferramenta. */
export interface ImageRef {
  /** Caminho do arquivo, ou um endereço data: com a imagem. */
  readonly source: string
  /** Quando apareceu, em milissegundos. */
  readonly at: number
}

/** Tudo o que o painel mostra de uma sessão. */
export interface Production {
  readonly plan: readonly PlanItem[]
  /** As imagens mais recentes primeiro (até 12). */
  readonly images: readonly ImageRef[]
  readonly steps: readonly Step[]
  readonly files: readonly FileChange[]
  readonly models: readonly ModelUse[]
  /** Pausa agendada (retomada automática ou nova tentativa): quando volta e por quê. */
  readonly paused?: { readonly at: number; readonly attempt: number; readonly reason: string }
  /** Erro final da última resposta. */
  readonly error?: string
  /** Como o último trabalho terminou: succeeded, failed ou interrupted (parou no meio). */
  readonly outcome?: "succeeded" | "failed" | "interrupted"
  /** Tokens somados das respostas. */
  readonly tokens: number
  /** Início da sessão (primeira resposta), em milissegundos. */
  readonly started?: number
}

const KIND = new Map<string, StepKind>([
  ["write", "create"],
  ["edit", "edit"],
  ["patch", "edit"],
  ["read", "read"],
  ["glob", "search"],
  ["grep", "search"],
  ["shell", "run"],
  ["bash", "run"],
  ["webfetch", "web"],
  ["websearch", "web"],
  ["todowrite", "plan"],
  ["subagent", "delegate"],
  ["task", "delegate"],
  ["question", "ask"],
])

const STATUS = new Map<string, Step["status"]>([
  ["completed", "done"],
  ["error", "failed"],
])

const text = Schema.optional(Schema.String)

// O que cada ferramenta mexe (o primeiro campo presente vence) e o plano da todowrite; o resto da entrada é ignorado.
const decodeTarget = Schema.decodeUnknownOption(
  Schema.Struct({
    path: text,
    filePath: text,
    command: text,
    url: text,
    query: text,
    pattern: text,
    description: text,
    prompt: text,
  }),
)

const decodePlan = Schema.decodeUnknownOption(
  Schema.Struct({ todos: Schema.Array(Schema.Struct({ content: Schema.String, status: Schema.String })) }),
)

function inputOf(part: ToolPart) {
  if (part.state.status !== "streaming") return part.state.input

  try {
    return JSON.parse(part.state.input)
  } catch {
    return {}
  }
}

function targetOf(part: ToolPart) {
  const input = Option.getOrUndefined(decodeTarget(inputOf(part)))

  if (!input) return ""

  return (
    input.path ||
    input.filePath ||
    input.command ||
    input.url ||
    input.query ||
    input.pattern ||
    input.description ||
    (input.prompt ?? "").slice(0, 80)
  )
}

function planOf(part: ToolPart): readonly PlanItem[] | undefined {
  const metadata = part.state.status === "streaming" ? undefined : part.state.metadata

  return Option.getOrUndefined(decodePlan(metadata).pipe(Option.orElse(() => decodePlan(inputOf(part)))))?.todos
}

const IMAGE_FILE = /\.(png|jpe?g|webp|gif|bmp)$/i

// Caminhos de imagem citados no texto de uma ferramenta (Windows ou relativos), ex.: a captura do Godot.
const IMAGE_IN_TEXT = /(?:[A-Za-z]:[\\/]|\.{0,2}[\\/]|\b)[^\s"'`<>|*?]+\.(?:png|jpe?g|webp|gif|bmp)\b/gi

function imagesOf(part: ToolPart, target: string) {
  const found = new Set<string>()

  if (IMAGE_FILE.test(target)) found.add(target)

  if (part.state.status !== "completed" && part.state.status !== "error") return found

  for (const item of part.state.content ?? []) {
    if (item.type === "file" && item.mime.startsWith("image/")) found.add(item.uri)

    if (item.type === "text") for (const match of item.text.match(IMAGE_IN_TEXT) ?? []) found.add(match)
  }

  return found
}

/** Monta a visão de produção a partir das mensagens da sessão (as mais antigas primeiro). */
export function production(messages: readonly SessionMessageInfo[]): Production {
  let plan: readonly PlanItem[] = []
  const steps: Step[] = []
  const files = new Map<string, FileChange["change"]>()
  const images = new Map<string, number>()
  const models: ModelUse[] = []
  let paused: Production["paused"]
  let error: string | undefined
  let outcome: Production["outcome"]
  // O erro da última tentativa que falhou sem resposta: o motivo da próxima troca de modelo.
  let failure: string | undefined
  let tokens = 0
  let started: number | undefined

  for (const message of messages) {
    if (message.type === "idle") outcome = message.outcome

    if (message.type === "user") outcome = undefined

    if (message.type !== "assistant") continue
    started ??= message.time.created
    const model = `${message.model.providerID}/${message.model.id}`
    const last = models.at(-1)

    if (last?.model === model) models[models.length - 1] = { ...last, count: last.count + 1 }
    else models.push({ model, count: 1, reason: failure, at: message.time.created })
    failure = message.error && message.content.length === 0 ? message.error.type : undefined

    if (message.tokens) tokens += message.tokens.input + message.tokens.output + message.tokens.reasoning
    paused = message.retry
      ? { at: message.retry.at, attempt: message.retry.attempt, reason: message.retry.error.message }
      : undefined
    error = message.error?.message

    for (const part of message.content) {
      if (part.type !== "tool") continue
      const kind = KIND.get(part.name) ?? "other"

      if (kind === "plan") plan = planOf(part) ?? plan

      const status = STATUS.get(part.state.status) ?? "running"

      const target = targetOf(part)
      steps.push({ id: part.id, kind, tool: part.name, target, status, started: part.time.created, ended: part.time.completed })

      for (const source of imagesOf(part, target)) images.set(source, part.time.completed ?? part.time.created)

      if ((kind === "create" || kind === "edit") && target && status !== "failed") {
        // Criado continua criado mesmo se depois for editado.
        if (files.get(target) !== "created") files.set(target, kind === "create" ? "created" : "edited")
      }
    }
  }

  return {
    plan,
    steps,
    files: [...files].map(([path, change]) => ({ path, change })),
    images: [...images]
      .map(([source, at]) => ({ source, at }))
      .toSorted((a, b) => b.at - a.at)
      .slice(0, 12),
    models,
    paused,
    error,
    outcome,
    tokens,
    started,
  }
}

/** A situação de uma sessão para o painel, a aba e os avisos. */
export type Situation = "working" | "paused" | "failed" | "interrupted" | "done" | "empty"

/** Resume a situação: trabalhando, pausada (retomada agendada), com erro, parada no meio, concluída ou vazia. */
export function situation(view: Production, running: boolean, now: number): Situation {
  if (view.paused && view.paused.at > now) return "paused"

  if (running) return "working"

  if (view.outcome === "interrupted") return "interrupted"

  if (view.error || view.outcome === "failed") return "failed"

  return view.steps.length || view.started ? "done" : "empty"
}

/** O nome curto de um modelo (sem o provedor): "openrouter/nvidia/x:free" vira "x:free". */
export function modelName(model: string) {
  return model.split("/").at(-1) ?? model
}

/** O provedor de "provedor/modelo". */
export function providerName(model: string) {
  return model.split("/")[0] ?? ""
}

/** Só o nome do arquivo de um caminho. */
export function basename(path: string) {
  return path.split(/[\\/]/).filter(Boolean).at(-1) ?? path
}

/** Duração legível: 4s, 1min 12s, 2h 05min. */
export function duration(ms: number) {
  const seconds = Math.max(0, Math.round(ms / 1000))

  if (seconds < 60) return `${seconds}s`
  const minutes = Math.floor(seconds / 60)

  if (minutes < 60) return `${minutes}min ${String(seconds % 60).padStart(2, "0")}s`

  return `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, "0")}min`
}
