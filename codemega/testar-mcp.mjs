// Liga um servidor MCP por stdio e lista as ferramentas dele (confere o catálogo do Codemega).
//   node codemega/testar-mcp.mjs <comando> [argumentos...]
//   node codemega/testar-mcp.mjs uvx excel-mcp-server stdio --allow-dir C:\Users\User
import { spawn } from "node:child_process"

const [comando, ...args] = process.argv.slice(2)
const servidor = spawn(comando, args, {
  env: { ...process.env, UV_CACHE_DIR: "D:\\DevTools\\uv-cache", npm_config_cache: "D:\\DevTools\\npm-cache" },
  stdio: ["pipe", "pipe", "ignore"],
  shell: process.platform === "win32",
})
let buffer = "", id = 0
const esperando = new Map()
servidor.stdout.on("data", (d) => {
  buffer += d
  let i
  while ((i = buffer.indexOf("\n")) >= 0) {
    const linha = buffer.slice(0, i)
    buffer = buffer.slice(i + 1)
    try { const m = JSON.parse(linha); esperando.get(m.id)?.(m) } catch {}
  }
})
const pedir = (method, params) => new Promise((ok) => {
  const n = ++id
  esperando.set(n, ok)
  servidor.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: n, method, params }) + "\n")
})
const desistir = setTimeout(() => { console.log(`${comando} ${args.join(" ")}: NÃO respondeu em 180 s`); servidor.kill(); process.exit(1) }, 180000)
await pedir("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "codemega-teste", version: "1" } })
servidor.stdin.write(JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) + "\n")
const ferramentas = (await pedir("tools/list", {})).result?.tools ?? []
clearTimeout(desistir)
console.log(`${args[0] === "--from" ? args[1] : args[0]}: ${ferramentas.length} ferramentas — ${ferramentas.slice(0, 8).map((f) => f.name).join(", ")}${ferramentas.length > 8 ? ", …" : ""}`)
servidor.kill()
process.exit(0)
