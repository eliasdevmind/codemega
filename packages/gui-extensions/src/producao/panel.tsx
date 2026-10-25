// Codemega: o painel "Produção ao vivo" — situação, plano, passo atual, passos, arquivos e modelos de uma sessão.
import { For, Show, createMemo, createSignal, onCleanup, onMount, type JSX } from "solid-js"
import { useExtension, type MountedSession, type SessionScreen } from "../sdk"
import type definition from "./index"
import { basename, duration, modelName, production, providerName, situation, type Step, type StepKind } from "./model"

const ICON: Readonly<Record<StepKind, string>> = {
  create: "✚",
  edit: "✎",
  read: "◉",
  search: "⌕",
  run: "▶",
  web: "◎",
  plan: "☰",
  delegate: "⇄",
  ask: "?",
  other: "✦",
}

function Section(props: { title: string; aside?: JSX.Element; children: JSX.Element }) {
  return (
    <section class="cm-prod-section">
      <header class="cm-prod-section-head">
        <span class="cm-prod-section-title">{props.title}</span>
        <Show when={props.aside}>
          <span class="cm-prod-section-aside">{props.aside}</span>
        </Show>
      </header>
      {props.children}
    </section>
  )
}

/** Miniatura de uma imagem: endereço data: direto; arquivo carregado pela tela da sessão. */
function Thumb(props: { source: string; screen: SessionScreen; onOpen: () => void }) {
  const inline = () => props.source.startsWith("data:")
  const path = () => (inline() ? "" : props.screen.file.resolve(props.source))

  onMount(() => {
    if (!inline()) void props.screen.file.sync(path(), { silent: true }).catch(() => undefined)
  })

  const url = createMemo((previous: string | undefined) => {
    if (previous?.startsWith("blob:")) URL.revokeObjectURL(previous)

    if (inline()) return props.source
    const content = props.screen.file.get(path())?.content

    if (!content || content.type !== "binary") return undefined
    const bytes = content.bytes ?? Uint8Array.from(atob(content.content), (char) => char.charCodeAt(0))

    // Copia para um ArrayBuffer comum (o Blob não aceita SharedArrayBuffer).
    return URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: content.mimeType ?? "image/png" }))
  })

  onCleanup(() => {
    const last = url()

    if (last?.startsWith("blob:")) URL.revokeObjectURL(last)
  })

  return (
    <button type="button" class="cm-prod-thumb" title={props.source} onClick={() => props.onOpen()}>
      <Show when={url()} fallback={<span class="cm-prod-muted">…</span>}>
        {(src) => <img src={src()} alt={basename(props.source)} loading="lazy" />}
      </Show>
      <span class="cm-prod-thumb-name">{basename(props.source)}</span>
    </button>
  )
}

/** O painel de uma sessão. */
export function ProductionPanel(props: { session: MountedSession; screen: SessionScreen }) {
  const ctx = useExtension<typeof definition>()
  const [now, setNow] = createSignal(Date.now())
  const timer = setInterval(() => setNow(Date.now()), 1000)
  onCleanup(() => clearInterval(timer))

  const data = () => props.session.server.data
  const messages = createMemo(() => (props.session.id ? data().session.message.list(props.session.id) : []))
  const view = createMemo(() => production(messages()))
  const running = createMemo(() => (props.session.id ? data().session.status(props.session.id) === "running" : false))

  const paused = createMemo(() => {
    const pause = view().paused

    return pause && pause.at > now() ? pause : undefined
  })

  const state = createMemo(() =>
    props.session.server.connected ? situation(view(), running(), now()) : "offline",
  )

  const current = createMemo(() => view().steps.findLast((step) => step.status === "running"))
  const plan = createMemo(() => view().plan)
  const planDone = createMemo(() => plan().filter((item) => item.status === "completed").length)
  const recent = createMemo(() => view().steps.toReversed().slice(0, 14))

  // Os funcionários (subagentes) que esta sessão chamou, inclusive os que trabalham em paralelo.
  const team = createMemo(() => {
    const id = props.session.id

    if (!id) return []

    return data()
      .session.family(id)
      .flatMap((child) => {
        const info = child === id ? undefined : data().session.get(child)

        if (!info || info.parentID !== id) return []
        const status = data().session.status(child)
        const state = status === "running" ? "working" : info.outcome === "failed" ? "failed" : "done"

        return [{ id: child, agent: info.agent ?? "", title: info.title ?? "", model: info.model?.id ?? "", state }]
      })
  })

  const teamWorking = createMemo(() => team().filter((member) => member.state === "working").length)
  const model = createMemo(() => view().models.at(-1)?.model)

  // A troca de modelo mais recente, se aconteceu há menos de 10 minutos: fica em destaque no topo.
  const switched = createMemo(() => {
    const last = view().models.at(-1)
    const before = view().models.at(-2)

    if (!last || !before || !last.reason || now() - last.at > 600_000) return undefined

    return { from: before.model, to: last.model, reason: last.reason }
  })

  const reason = (type: string) => {
    const key = `reason.${type.replace("provider.", "")}`
    const text = ctx.t(key)

    return text === key ? type : text
  }

  const label = (step: Step) => ctx.t(`step.${step.kind}`, { target: step.target ? basename(step.target) : step.tool })
  const stepTime = (step: Step) => duration((step.ended ?? now()) - step.started)
  const clock = (ms: number) => new Date(ms).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })

  return (
    <div class="cm-prod" data-state={state()}>
      <div class="cm-prod-hero">
        <div class="cm-prod-status">
          <span class="cm-prod-pulse" />
          <span class="cm-prod-status-text">{ctx.t(`state.${state()}`)}</span>
          <Show when={running() && view().started}>
            {(started) => <span class="cm-prod-muted">{duration(now() - started())}</span>}
          </Show>
        </div>
        <Show when={paused()}>
          {(pause) => (
            <div class="cm-prod-pause">
              <span class="cm-prod-star">✦</span>
              <div>
                <div>
                  {ctx.t("pause.resume", { time: clock(pause().at), left: duration(pause().at - now()) })}
                </div>
                <div class="cm-prod-muted">{ctx.t("pause.why", { attempt: String(pause().attempt), reason: pause().reason })}</div>
              </div>
            </div>
          )}
        </Show>
        <Show when={state() === "failed" && view().error}>
          {(message) => <div class="cm-prod-error">{message()}</div>}
        </Show>
        <Show when={switched()}>
          {(change) => (
            <div class="cm-prod-switch">
              <span class="cm-prod-switch-icon">⇄</span>
              <div>
                <div>{ctx.t("switch.to", { model: modelName(change().to), provider: providerName(change().to) })}</div>
                <div class="cm-prod-muted">
                  {ctx.t("switch.why", { model: modelName(change().from), reason: reason(change().reason) })}
                </div>
              </div>
            </div>
          )}
        </Show>
        <div class="cm-prod-chips">
          <Show when={model()}>{(name) => <span class="cm-prod-chip">{name()}</span>}</Show>
          <span class="cm-prod-chip" data-tone={props.session.server.connected ? "ok" : "bad"}>
            {ctx.t(props.session.server.connected ? "connection.on" : "connection.off")}
          </span>
          <Show when={view().tokens > 0}>
            <span class="cm-prod-chip">{ctx.t("tokens", { count: view().tokens.toLocaleString() })}</span>
          </Show>
        </div>
      </div>

      <Show when={current()}>
        {(step) => (
          <Section title={ctx.t("section.now")} aside={stepTime(step())}>
            <div class="cm-prod-now" data-kind={step().kind}>
              <span class="cm-prod-icon">{ICON[step().kind]}</span>
              <span class="cm-prod-now-text">{label(step())}</span>
            </div>
          </Section>
        )}
      </Show>
      <Show when={state() === "working" && !current()}>
        <Section title={ctx.t("section.now")}>
          <div class="cm-prod-now cm-prod-thinking">
            <span class="cm-prod-icon">✦</span>
            <span class="cm-prod-now-text">{ctx.t("thinking")}</span>
          </div>
        </Section>
      </Show>
      <Show when={state() === "interrupted"}>
        <div class="cm-prod-pause">
          <span class="cm-prod-star">✦</span>
          <div>{ctx.t("interrupted")}</div>
        </div>
      </Show>

      <Show when={team().length > 0}>
        <Section
          title={ctx.t("section.team")}
          aside={teamWorking() > 0 ? ctx.t("team.parallel", { count: String(teamWorking()) }) : String(team().length)}
        >
          <ul class="cm-prod-team">
            <For each={team()}>
              {(member) => (
                <li data-state={member.state} title={member.title}>
                  <span class="cm-prod-tab-dot" data-state={member.state} />
                  <div class="cm-prod-team-main">
                    <span class="cm-prod-team-agent">{member.agent || member.title}</span>
                    <span class="cm-prod-muted cm-prod-team-title">{member.title}</span>
                  </div>
                  <span class="cm-prod-muted cm-prod-team-model">{modelName(member.model)}</span>
                </li>
              )}
            </For>
          </ul>
        </Section>
      </Show>

      <Show when={plan().length > 0}>
        <Section title={ctx.t("section.plan")} aside={`${planDone()}/${plan().length}`}>
          <div class="cm-prod-bar">
            <div class="cm-prod-bar-fill" style={{ width: `${(planDone() / plan().length) * 100}%` }} />
          </div>
          <ul class="cm-prod-plan">
            <For each={plan()}>
              {(item) => (
                <li data-status={item.status}>
                  <span class="cm-prod-check" />
                  <span>{item.content}</span>
                </li>
              )}
            </For>
          </ul>
        </Section>
      </Show>

      <Show when={view().images.length > 0}>
        <Section title={ctx.t("section.images")} aside={String(view().images.length)}>
          <div class="cm-prod-thumbs">
            <For each={view().images}>
              {(image) => (
                <Thumb
                  source={image.source}
                  screen={props.screen}
                  onOpen={() => {
                    if (!image.source.startsWith("data:")) ctx.links.open({ href: image.source, exact: true })
                  }}
                />
              )}
            </For>
          </div>
        </Section>
      </Show>

      <Show when={view().files.length > 0}>
        <Section title={ctx.t("section.files")} aside={String(view().files.length)}>
          <ul class="cm-prod-files">
            <For each={view().files}>
              {(file) => (
                <li title={file.path}>
                  <span class="cm-prod-tag" data-change={file.change}>
                    {ctx.t(`file.${file.change}`)}
                  </span>
                  <span class="cm-prod-file">{basename(file.path)}</span>
                </li>
              )}
            </For>
          </ul>
        </Section>
      </Show>

      <Show when={recent().length > 0}>
        <Section title={ctx.t("section.steps")} aside={String(view().steps.length)}>
          <ol class="cm-prod-steps">
            <For each={recent()}>
              {(step) => (
                <li data-status={step.status} data-kind={step.kind} title={step.target}>
                  <span class="cm-prod-icon">{ICON[step.kind]}</span>
                  <span class="cm-prod-step-text">{label(step)}</span>
                  <span class="cm-prod-muted">{stepTime(step)}</span>
                </li>
              )}
            </For>
          </ol>
        </Section>
      </Show>

      <Show when={view().models.length > 0}>
        <Section title={ctx.t("section.models")} aside={String(view().models.length)}>
          <ol class="cm-prod-models">
            <For each={view().models}>
              {(use) => (
                <li>
                  <Show when={use.reason}>{(why) => <div class="cm-prod-models-why">✕ {reason(why())}</div>}</Show>
                  <div class="cm-prod-models-row">
                    <span class="cm-prod-models-name">{modelName(use.model)}</span>
                    <span class="cm-prod-muted">{providerName(use.model)}</span>
                    <span class="cm-prod-muted">×{use.count}</span>
                  </div>
                </li>
              )}
            </For>
          </ol>
        </Section>
      </Show>

      <Show when={state() === "empty"}>
        <div class="cm-prod-empty">
          <span class="cm-prod-star">✦</span>
          <p>{ctx.t("empty")}</p>
        </div>
      </Show>
    </div>
  )
}
