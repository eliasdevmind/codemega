@echo off
rem Codemega em desenvolvimento: motor a partir do código (porta 4096), com dados à parte para não disputar o banco do app instalado.
set "PATH=D:\DevTools\bun\1.4.4;%PATH%"
set "XDG_DATA_HOME=D:\DevTools\build\codemega-dev\data"
set "XDG_STATE_HOME=D:\DevTools\build\codemega-dev\state"
set "XDG_CACHE_HOME=D:\DevTools\build\codemega-dev\cache"
set "OPENCODE_CHANNEL=dev"
rem Senha só da prévia local (127.0.0.1); a interface usa ?auth_token=base64("opencode:codemega-dev").
set "OPENCODE_SERVER_PASSWORD=codemega-dev"
cd /d "%~dp0.."
bun run --cwd packages/cli src/index.ts serve --hostname 127.0.0.1 --port 4096
