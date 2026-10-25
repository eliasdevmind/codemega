import { EOL } from "node:os"
import { readFile, writeFile } from "node:fs/promises"
import { Effect } from "effect"
import { applyEdits, modify, parse } from "jsonc-parser"
import { Global } from "@opencode/util/global"
import { Commands } from "../../commands"
import { Runtime } from "../../../framework/runtime"
import { resolveConfigPath } from "./add"

// Codemega: tira um servidor MCP do arquivo de configuração (o do projeto ou, com --global, o global).
export default Runtime.handler(
  Commands.commands.mcp.commands.remove,
  Effect.fn("cli.mcp.remove")(function* (input) {
    const global = yield* Global.Service
    const configPath = yield* Effect.promise(() => resolveConfigPath(input.global ? global.config : process.cwd()))
    const text = yield* Effect.promise(() => readFile(configPath, "utf8").catch(() => undefined))
    const servers = text === undefined ? undefined : parse(text)?.mcp?.servers
    if (!servers || !(input.name in servers))
      return yield* Effect.fail(new Error(`MCP server "${input.name}" not found in ${configPath}`))
    const edits = modify(text!, ["mcp", "servers", input.name], undefined, {
      formattingOptions: { tabSize: 2, insertSpaces: true },
    })
    yield* Effect.promise(() => writeFile(configPath, applyEdits(text!, edits)))
    process.stdout.write(`MCP server "${input.name}" removed from ${configPath}` + EOL)
  }),
)
