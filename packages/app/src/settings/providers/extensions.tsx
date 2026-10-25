import { Component, For, Show, createEffect, createMemo, createResource, createSignal } from "solid-js"
import { Button } from "@opencode/ui/button"
import { TextInput } from "@opencode/ui/text-input"
import { catalog, type CatalogEntry } from "@opencode/schema/codemega-mcp-catalog"
import { Icon } from "@opencode/ui/icon"
import { Switch } from "@opencode/ui/switch"
import { Tabs } from "@opencode/ui/tabs"
import { useLanguage } from "@/runtime/i18n/language"
import { useData } from "@/runtime/server/current"
import { useServerSDK } from "@/runtime/server/client"
import { useMcpToggle } from "@/providers/connect/mcp"
import { pluginLabels } from "@/providers/catalog/plugin"
import { ExternalLink } from "@/runtime/platform/external-link"
import { SettingsList } from "@/settings/list"
import type { SettingsView } from "@/settings/surface"
import "@/settings/settings.css"
import { CODEMEGA_GUIDE } from "@/codemega/links"

interface McpRowItem {
  name: string
  enabled: boolean
}

interface PluginRowItem {
  name: string
}

export const SettingsExtensions: Component<{
  subtab?: SettingsView["subtab"]
  onSubtab: (value: SettingsView["subtab"]) => void
}> = (props) => {
  const language = useLanguage()
  const serverSdk = useServerSDK()
  const data = useData()

  // Reading `.latest` rethrows a failed fetch, so these lists fall back to empty instead of crashing the page.
  const [mcpList, { refetch: refetchMcp }] = createResource(
    () => serverSdk.connection.status() === "connected",
    () =>
      serverSdk.api.mcp
        .list()
        .then((result) => result.data)
        .catch(() => []),
    { initialValue: [] },
  )

  const toggleMcp = useMcpToggle(() => undefined, refetchMcp)

  const mcps = createMemo<McpRowItem[]>(() => {
    return (mcpList.latest ?? []).map((server) => ({
      name: server.name,
      enabled: server.status.status === "connected",
    }))
  })

  // Codemega: adicionar e remover servidores do catálogo grava na configuração global e recarrega a lista.
  const [catalogBusy, setCatalogBusy] = createSignal<string>()
  const [catalogError, setCatalogError] = createSignal<string>()
  const installed = createMemo(() => new Set((mcpList.latest ?? []).map((server) => server.name)))
  const setCatalogServer = async (entry: CatalogEntry, add: boolean) => {
    if (catalogBusy()) return
    setCatalogBusy(entry.id)
    setCatalogError(undefined)
    try {
      await serverSdk.api.config.update({ mcp: { [entry.id]: add ? structuredClone(entry.server) : null } } as never)
      // A configuração recarrega em segundo plano; dá um tempo para o servidor ligar antes de listar de novo.
      await new Promise((done) => setTimeout(done, 1500))
      await refetchMcp()
    } catch (error) {
      setCatalogError(error instanceof Error ? error.message : String(error))
    } finally {
      setCatalogBusy(undefined)
    }
  }

  // Codemega: MCP próprio, por comando local (ex.: npx -y pacote) ou por endereço (https://…/mcp).
  const [customName, setCustomName] = createSignal("")
  const [customTarget, setCustomTarget] = createSignal("")
  const customValid = createMemo(() => /^[a-z0-9][a-z0-9_-]*$/i.test(customName().trim()) && customTarget().trim() !== "")
  const addCustom = async () => {
    if (!customValid() || catalogBusy()) return
    const target = customTarget().trim()
    const remote = /^https?:\/\//i.test(target)
    const command = target.match(/"[^"]*"|\S+/g)?.map((part) => part.replace(/^"|"$/g, "")) ?? []
    const server = remote
      ? { type: "remote" as const, url: target, codemode: false }
      : { type: "local" as const, command, codemode: false }
    setCatalogBusy(customName().trim())
    setCatalogError(undefined)
    try {
      await serverSdk.api.config.update({ mcp: { [customName().trim()]: server } } as never)
      setCustomName("")
      setCustomTarget("")
      await new Promise((done) => setTimeout(done, 1500))
      await refetchMcp()
    } catch (error) {
      setCatalogError(error instanceof Error ? error.message : String(error))
    } finally {
      setCatalogBusy(undefined)
    }
  }

  const handleMcpToggle = (item: McpRowItem, checked: boolean) => {
    if (item.enabled === checked || toggleMcp.isPending) return
    toggleMcp.mutate(item.name)
  }

  const [pluginList] = createResource(
    () => serverSdk.connection.status() === "connected",
    () =>
      serverSdk.api.plugin
        .list()
        .then((result) => result.data)
        .catch(() => []),
    { initialValue: [] },
  )

  const plugins = createMemo<PluginRowItem[]>(() => pluginLabels(pluginList.latest ?? []).map((name) => ({ name })))

  createEffect(() => {
    if (serverSdk.connection.status() !== "connected") return
    void data.location.skill.sync().catch(() => undefined)
  })
  const skills = () => data.location.skill.list() ?? []

  return (
    <>
      <div class="settings-tab-header">
        <div class="settings-tab-header-row">
          <div class="flex flex-col gap-1">
            <h2 class="settings-tab-title">{language.t("settings.tab.extensions")}</h2>
            <span class="text-11-regular text-v2-text-text-muted">{language.t("settings.extensions.description")}</span>
          </div>
        </div>
      </div>

      <div class="settings-tab-body">
        <Tabs
          variant="pill"
          value={props.subtab ?? "mcps"}
          onChange={(value) => {
            if (value === "mcps" || value === "plugins" || value === "skills") props.onSubtab(value)
          }}
          class="settings-extensions-tabs settings-subtabs"
        >
          <Tabs.List>
            <Tabs.Trigger value="mcps">{language.t("settings.extensions.tab.mcps")}</Tabs.Trigger>
            <Tabs.Trigger value="plugins">{language.t("settings.extensions.tab.plugins")}</Tabs.Trigger>
            <Tabs.Trigger value="skills">{language.t("settings.extensions.tab.skills")}</Tabs.Trigger>
          </Tabs.List>

          <Tabs.Content value="mcps">
            <div class="settings-section">
              <div class="flex items-center justify-between">
                <span class="settings-extension-heading text-13-medium">
                  {language.t("settings.extensions.availableAll")}
                </span>
                <span class="text-13-regular text-v2-text-text-muted">
                  {language.t("settings.extensions.manageConfig")}
                </span>
              </div>
              <SettingsList variant="catalog">
                <For each={mcps()}>
                  {(item) => (
                    <div class="settings-extension-row">
                      <div class="settings-extension-lead">
                        <Icon name="mcp" class="text-v2-icon-icon-muted shrink-0" />
                        <span class="settings-extension-name truncate">{item.name}</span>
                      </div>
                      <Switch checked={item.enabled} onChange={(checked) => handleMcpToggle(item, checked)} hideLabel>
                        {item.name}
                      </Switch>
                    </div>
                  )}
                </For>
              </SettingsList>
            </div>
            <div class="settings-section">
              <div class="flex items-center justify-between">
                <span class="settings-extension-heading text-13-medium">{language.t("codemega.mcp.catalog.title")}</span>
                <span class="text-13-regular text-v2-text-text-muted">{language.t("codemega.mcp.catalog.hint")}</span>
              </div>
              <Show when={catalogError()}>
                <span class="text-13-regular text-v2-text-text-critical">{catalogError()}</span>
              </Show>
              <SettingsList variant="catalog">
                <For each={catalog}>
                  {(entry) => (
                    <div class="settings-extension-row">
                      <div class="settings-extension-lead">
                        <Icon name="mcp" class="text-v2-icon-icon-muted shrink-0" />
                        <div class="flex min-w-0 flex-col">
                          <span class="settings-extension-name truncate">
                            {entry.name} <span class="text-v2-text-text-muted">· {entry.category}</span>
                          </span>
                          <span class="text-12-regular text-v2-text-text-muted">{entry.description}</span>
                        </div>
                      </div>
                      <Button
                        size="small"
                        variant="neutral"
                        icon={installed().has(entry.id) ? undefined : "plus"}
                        disabled={catalogBusy() !== undefined}
                        onClick={() => void setCatalogServer(entry, !installed().has(entry.id))}
                      >
                        {catalogBusy() === entry.id
                          ? "…"
                          : language.t(installed().has(entry.id) ? "codemega.mcp.remove" : "codemega.mcp.add")}
                      </Button>
                    </div>
                  )}
                </For>
              </SettingsList>
            </div>
            <div class="settings-section">
              <div class="flex items-center justify-between">
                <span class="settings-extension-heading text-13-medium">{language.t("codemega.mcp.custom.title")}</span>
                <span class="text-13-regular text-v2-text-text-muted">{language.t("codemega.mcp.custom.hint")}</span>
              </div>
              <form
                class="flex flex-col gap-2 sm:flex-row"
                onSubmit={(event) => {
                  event.preventDefault()
                  void addCustom()
                }}
              >
                <div class="sm:w-[180px]">
                  <TextInput
                    type="text"
                    appearance="base"
                    value={customName()}
                    onInput={(event) => setCustomName(event.currentTarget.value)}
                    placeholder={language.t("codemega.mcp.custom.name")}
                    aria-label={language.t("codemega.mcp.custom.name")}
                    spellcheck={false}
                    autocomplete="off"
                  />
                </div>
                <div class="min-w-0 flex-1">
                  <TextInput
                    type="text"
                    appearance="base"
                    value={customTarget()}
                    onInput={(event) => setCustomTarget(event.currentTarget.value)}
                    placeholder={language.t("codemega.mcp.custom.target")}
                    aria-label={language.t("codemega.mcp.custom.target")}
                    spellcheck={false}
                    autocomplete="off"
                    style={{ "font-family": "var(--font-family-mono)" }}
                  />
                </div>
                <Button type="submit" size="normal" variant="neutral" icon="plus" disabled={!customValid() || catalogBusy() !== undefined}>
                  {language.t("codemega.mcp.add")}
                </Button>
              </form>
            </div>
          </Tabs.Content>

          <Tabs.Content value="plugins">
            <div class="settings-section">
              <div class="flex items-center justify-between">
                <span class="settings-extension-heading text-13-medium">
                  {language.t("settings.extensions.availableAll")}
                </span>
                <span class="text-13-regular text-v2-text-text-muted">
                  {language.t("settings.extensions.manageConfig")}
                </span>
              </div>
              <SettingsList variant="catalog">
                <For each={plugins()}>
                  {(plugin) => (
                    <div class="settings-extension-row">
                      <div class="settings-extension-lead">
                        <Icon name="cube" class="text-v2-icon-icon-muted shrink-0" />
                        <span class="settings-extension-name truncate">{plugin.name}</span>
                      </div>
                    </div>
                  )}
                </For>
              </SettingsList>
            </div>
          </Tabs.Content>

          <Tabs.Content value="skills">
            <div class="settings-section">
              <div class="flex items-center justify-between">
                <span class="settings-extension-heading text-13-medium">
                  {language.t("settings.extensions.availableAll")}
                </span>
                <ExternalLink class="settings-extension-link text-13-regular" href={CODEMEGA_GUIDE}>
                  {language.t("settings.extensions.addSkills")}
                </ExternalLink>
              </div>
              <SettingsList variant="catalog">
                <For each={skills()}>
                  {(skill) => (
                    <div class="settings-extension-row">
                      <div class="settings-extension-lead">
                        <Icon name="post-skill" class="text-v2-icon-icon-muted shrink-0" />
                        <span class="settings-extension-name truncate">{skill.name}</span>
                      </div>
                    </div>
                  )}
                </For>
              </SettingsList>
            </div>
          </Tabs.Content>
        </Tabs>
      </div>
    </>
  )
}
