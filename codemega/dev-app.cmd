@echo off
rem Codemega em desenvolvimento: interface (Vite) na porta 4444, ligada ao motor de dev-motor.cmd.
set "PATH=D:\DevTools\bun\1.4.4;%PATH%"
cd /d "%~dp0..\packages\app"
bun run dev -- --port 4444 --host 127.0.0.1
