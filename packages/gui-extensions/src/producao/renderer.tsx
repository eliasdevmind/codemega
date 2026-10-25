// createEffect vigia a passagem de situação (pausou, retomou, terminou) de todas as abas abertas; não há primitivo
// do SDK para comparar o antes e o depois entre sessões.
// oxlint-disable-next-line eslint/no-restricted-imports -- veja acima
import { createEffect, createMemo, onCleanup } from "solid-js"
import { showToast } from "@opencode/ui/toast"
import { Panel, Style, type MountedSession, type PanelTab, type SessionRef, type Setup } from "../sdk"
import type definition from "./index"
import { production, situation, type Situation } from "./model"
import { ProductionPanel } from "./panel"
import styles from "./style.css?inline"

function situationOf(ref: SessionRef): Situation {
  const data = ref.server.data

  return situation(production(data.session.message.list(ref.id)), data.session.status(ref.id) === "running", Date.now())
}

function TabDot(props: { session: MountedSession }) {
  const state = createMemo(() => (props.session.id ? situationOf(props.session) : "empty"))

  return <span class="cm-prod-tab-dot" data-state={state()} />
}

const setup: Setup<typeof definition> = (ctx) => {
  ctx.add(Style, styles)

  // Uma aba fixa e a primeira: o painel abre sempre na Produção.
  const tab: PanelTab = {
    id: "main",
    get title() {
      return ctx.t("tab.title")
    },
    pinned: true,
    first: true,
    fallback: true,
    draggable: false,
    closable: false,
    label: (state) => (
      <div class="flex items-center gap-2">
        <TabDot session={state.session} />
        <div>{ctx.t("tab.title")}</div>
      </div>
    ),
  }

  ctx.add(
    Panel,
    (): Panel => ({
      id: "main",
      region: "side",
      mobile: { title: ctx.t("mobile.title"), order: 5, kind: "menu", icon: "status" },
      list: () => [tab],
      render: (props) => <ProductionPanel session={props.session} screen={props.screen} />,
    }),
  )

  const titleOf = (ref: SessionRef) => ref.server.data.session.get(ref.id)?.title || ctx.t("tab.title")
  const clock = (ms: number) => new Date(ms).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })

  // Avisa fora do app (notificação do sistema) quando a janela não está em foco; dentro dela, um aviso na tela.
  const notify = (title: string, body: string) => {
    if (!document.hasFocus() && "Notification" in window && Notification.permission !== "denied") {
      const show = () => new Notification(title, { body, silent: false })

      if (Notification.permission === "granted") show()
      else void Notification.requestPermission().then((permission) => permission === "granted" && show())

      return
    }

    showToast({ title, description: body })
  }

  // Avisos ao vivo: pausou (com a hora da retomada), retomou, parou com erro, terminou.
  const previous = new Map<string, Situation>()
  createEffect(() => {
    for (const ref of ctx.sessions.list()) {
      if (ref.pending || !ref.id) continue
      const now = situationOf(ref)
      const before = previous.get(ref.key)
      previous.set(ref.key, now)

      if (before === undefined || before === now) continue

      if (now === "paused") {
        const pause = production(ref.server.data.session.message.list(ref.id)).paused
        notify(ctx.t("notify.paused.title"), ctx.t("notify.paused.body", { title: titleOf(ref), time: clock(pause?.at ?? Date.now()) }))
      } else if (before === "paused" && now === "working") notify(ctx.t("notify.resumed.title"), titleOf(ref))
      else if (before === "working" && now === "failed") notify(ctx.t("notify.failed.title"), titleOf(ref))
      else if (before === "working" && now === "done") notify(ctx.t("notify.done.title"), titleOf(ref))
    }
  })

  // Lembrete ao abrir: abas com trabalho que parou no meio (ou com erro) ganham um aviso com "Retomar".
  const remind = setTimeout(() => {
    if (ctx.signal.aborted) return
    const refs = ctx.sessions.list().filter((ref) => !ref.pending && ref.id)
    void Promise.all(refs.map((ref) => ref.server.data.session.message.sync(ref.id).catch(() => undefined))).then(() => {
      if (ctx.signal.aborted) return

      const stuck = refs.filter((ref) => {
        const state = situationOf(ref)

        return state === "interrupted" || state === "failed"
      })

      if (stuck.length === 0) return
      showToast({
        title: ctx.t("remind.title"),
        description: ctx.t("remind.body", { list: stuck.map(titleOf).join(", ") }),
        persistent: true,
        actions: [
          {
            label: ctx.t("remind.resume"),
            variant: "primary",
            onClick: () => {
              for (const ref of stuck)
                void ref.server.data.session.prompt({ sessionID: ref.id, text: ctx.t("remind.prompt") }).catch(() => undefined)
            },
          },
          { label: ctx.t("common.dismiss"), onClick: "dismiss" },
        ],
      })
    })
  }, 4000)

  onCleanup(() => clearTimeout(remind))
}

export default setup
