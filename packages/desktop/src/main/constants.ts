import { app } from "electron"

type Channel = "local" | "dev" | "beta" | "prod"

const raw = import.meta.env.OPENCODE_CHANNEL

export const CHANNEL: Channel = raw === "local" || raw === "dev" || raw === "beta" || raw === "prod" ? raw : "dev"

export const VERSION = app.isPackaged ? app.getVersion() : (process.env.OPENCODE_VERSION ?? app.getVersion())

// Codemega: um nome e um id só, em qualquer canal (as pastas em %APPDATA% ficam separadas das do OpenCode).
export const APP_NAME = "Codemega"

export const APP_ID = "dev.codemega.desktop"
