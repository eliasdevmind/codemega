// Codemega: catálogo de servidores MCP prontos para adicionar com um clique (aba MCP do app) ou com
// `codemega mcp add <id>`. "{HOME}" vira a pasta do usuário quando o servidor é adicionado.
// Os pacotes rodam com `uvx` (Python, via uv) ou `npx` (Node) e são baixados na primeira vez que ligam.

export interface CatalogEntry {
  readonly id: string
  readonly name: string
  readonly description: string
  readonly category: "Documentos" | "Web" | "Raciocínio" | "Estúdio"
  readonly server:
    | {
        readonly type: "local"
        readonly command: readonly string[]
        readonly environment?: Readonly<Record<string, string>>
        readonly codemode: false
      }
    | { readonly type: "remote"; readonly url: string; readonly codemode: false }
}

// Caches de uv e npm no D: (o C: tem pouco espaço).
const caches = { UV_CACHE_DIR: "D:\\DevTools\\uv-cache", npm_config_cache: "D:\\DevTools\\npm-cache" }

export const catalog: readonly CatalogEntry[] = [
  {
    id: "excel",
    name: "Excel",
    description: "Cria, lê e edita planilhas (.xlsx): fórmulas, gráficos, tabelas e formatação, sem precisar do Excel.",
    category: "Documentos",
    server: {
      type: "local",
      command: ["uvx", "excel-mcp-server", "stdio", "--allow-dir", "{HOME}"],
      environment: caches,
      codemode: false,
    },
  },
  {
    id: "word",
    name: "Word",
    description: "Cria e edita documentos do Word (.docx): títulos, parágrafos, tabelas, imagens e estilos.",
    category: "Documentos",
    server: {
      type: "local",
      command: ["uvx", "--from", "office-word-mcp-server", "word_mcp_server"],
      environment: caches,
      codemode: false,
    },
  },
  {
    id: "ler-documentos",
    name: "Ler documentos",
    description: "Converte PDF, Word, Excel, PowerPoint, imagens e páginas em texto para a IA ler (MarkItDown).",
    category: "Documentos",
    server: { type: "local", command: ["uvx", "markitdown-mcp"], environment: caches, codemode: false },
  },
  {
    id: "navegador",
    name: "Navegador",
    description: "Abre sites, clica, preenche formulários e tira prints num navegador controlado (Playwright).",
    category: "Web",
    server: { type: "local", command: ["npx", "-y", "@playwright/mcp@latest"], environment: caches, codemode: false },
  },
  {
    id: "buscar-pagina",
    name: "Buscar página",
    description: "Baixa uma página da web e entrega o conteúdo como texto.",
    category: "Web",
    server: { type: "local", command: ["uvx", "mcp-server-fetch"], environment: caches, codemode: false },
  },
  {
    id: "documentacao",
    name: "Documentação (Context7)",
    description: "Documentação atualizada de bibliotecas e ferramentas de programação.",
    category: "Web",
    server: { type: "remote", url: "https://mcp.context7.com/mcp", codemode: false },
  },
  {
    id: "pensamento",
    name: "Pensar em etapas",
    description: "Ajuda o modelo a quebrar problemas difíceis em passos e revisar o raciocínio.",
    category: "Raciocínio",
    server: {
      type: "local",
      command: ["npx", "-y", "@modelcontextprotocol/server-sequential-thinking"],
      environment: caches,
      codemode: false,
    },
  },
  {
    id: "memoria",
    name: "Memória",
    description: "Guarda fatos e ligações entre eles para lembrar em outras conversas.",
    category: "Raciocínio",
    server: {
      type: "local",
      command: ["npx", "-y", "@modelcontextprotocol/server-memory"],
      environment: caches,
      codemode: false,
    },
  },
  {
    id: "hora",
    name: "Data e hora",
    description: "Data e hora atuais e conversão de fusos horários.",
    category: "Raciocínio",
    server: { type: "local", command: ["uvx", "mcp-server-time"], environment: caches, codemode: false },
  },
  {
    id: "estudio",
    name: "Estúdio de Jogos",
    description: "As ferramentas do estúdio: Godot, arte, apps Craft, git dos jogos e o Obsidian.",
    category: "Estúdio",
    server: {
      type: "local",
      command: ["node", "D:/area de produção Games/plugin/estudio-jogos/dist/servidor.mjs"],
      environment: { ESTUDIO_RAIZ: "D:/area de produção Games" },
      codemode: false,
    },
  },
]

/** The catalog entry's server with "{HOME}" filled in, ready to write into the config. */
export function resolve(entry: CatalogEntry, home: string) {
  if (entry.server.type === "remote") return { ...entry.server }
  return {
    ...entry.server,
    command: entry.server.command.map((part) => part.replaceAll("{HOME}", home)),
    ...(entry.server.environment ? { environment: { ...entry.server.environment } } : {}),
  }
}
