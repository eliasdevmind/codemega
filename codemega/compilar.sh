#!/usr/bin/env bash
# Compila o Codemega do código-fonte: motor (codemega.exe) + app de desktop (Codemega.exe).
#   bash codemega/compilar.sh            → tudo
#   bash codemega/compilar.sh --so-app   → só o app (reaproveita o motor já compilado)
# Saída: packages/desktop/dist/win-unpacked/Codemega.exe
set -euo pipefail
RAIZ="$(cd "$(dirname "$0")/.." && pwd)"
export PATH="/d/DevTools/bun/1.4.4:$PATH"
# Cada compilação ganha um número próprio (base 2.1.4 + commits do Codemega + commit atual). Sem isso o app
# reaproveitava a cópia do motor guardada para "2.1.4" e nunca usava o motor novo.
VERSAO_PADRAO="2.1.4-cm.$(git -C "$RAIZ" rev-list --count v2.1.4..HEAD).$(git -C "$RAIZ" rev-parse --short=7 HEAD)"
export OPENCODE_CHANNEL=dev OPENCODE_VERSION="${CODEMEGA_VERSAO:-$VERSAO_PADRAO}"
export BUN_INSTALL_CACHE_DIR='D:\DevTools\bun\cache'
export ELECTRON_CACHE='D:\DevTools\electron-cache' ELECTRON_BUILDER_CACHE='D:\DevTools\electron-builder-cache'
export TEMP='D:\DevTools\build\tmp' TMP='D:\DevTools\build\tmp'
mkdir -p /d/DevTools/build/tmp

if [ "${1:-}" != "--so-app" ]; then
  echo "== 1/4 motor (codemega.exe)"
  cd "$RAIZ/packages/cli"
  bun run script/build.ts --single --skip-install --skip-web-ui > /d/DevTools/build/tmp/codemega-motor.log 2>&1 || { tail -30 /d/DevTools/build/tmp/codemega-motor.log; exit 1; }
fi
MOTOR="$RAIZ/packages/cli/dist/cli-windows-x64/bin/codemega.exe"
"$MOTOR" --version

echo "== 2/4 ícones e motor dentro do app"
cd "$RAIZ/packages/desktop"
bun ./scripts/prebuild.ts

echo "== 3/4 interface (electron-vite)"
bun run build

echo "== 4/4 app de Windows (electron-builder)"
OPENCODE_CLI_TARGET=x86_64-pc-windows-msvc bun x electron-builder --win --x64 --dir --publish never --config electron-builder.config.ts
ls -la dist/win-unpacked/*.exe
