#!/usr/bin/env bun
import { $ } from "bun"

import { join } from "node:path"

import { copyBuiltCliToResources, resolveChannel } from "./utils"

const channel = resolveChannel()

// Codemega: o motor vem sempre do código compilado aqui (packages/cli/dist), nunca baixado do npm do OpenCode.
const dist = Bun.env.OPENCODE_CLI_DIST ?? join(import.meta.dirname, "..", "..", "cli", "dist")

await $`bun ./scripts/copy-icons.ts ${channel}`

await $`bun ./scripts/copy-metainfo.ts ${channel}`

await copyBuiltCliToResources(dist)
