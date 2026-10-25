import { EOL } from "node:os"
import { Effect } from "effect"
import { catalog } from "@opencode/schema/codemega-mcp-catalog"
import { Commands } from "../../commands"
import { Runtime } from "../../../framework/runtime"

// Codemega: lista o catálogo de servidores MCP prontos.
export default Runtime.handler(
  Commands.commands.mcp.commands.catalogo,
  Effect.fn("cli.mcp.catalogo")(function* () {
    const width = Math.max(...catalog.map((entry) => entry.id.length))
    const lines = catalog.map((entry) => `  ${entry.id.padEnd(width)}  ${entry.name} — ${entry.description}`)
    process.stdout.write(
      ["Servidores MCP prontos. Para adicionar: codemega mcp add <id> (ou --global para todos os projetos)", ...lines].join(EOL) + EOL,
    )
  }),
)
