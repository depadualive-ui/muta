# Tauri v2

## Instalador

`src-tauri/target/release/bundle/nsis/Muta_1.0.9_x64-setup.exe` (~32 MB).

## Qué incluye

- App React + Vite.
- Sidecar Node (`muta-server.exe`) con:
  - app estática;
  - motor DeepSeek API (`/api/classify`, `/api/tuki/chat`, `/api/engine`);
  - opcionalmente `runtime/google-oauth.json` si existe en la raíz del repo en el momento de `prepare-sidecar` (build privado; nunca se commitea);
  - scheduler de jornada (`/api/desk`, `/api/schedule/status`).
- El sidecar arranca al abrir y se apaga con la app.

## Scheduler

El horario se guarda en:

```
%USERPROFILE%\.muta-v2\schedules.json
```

El sidecar decide si el usuario está dentro del horario. La app consulta cada
30 segundos y activa modo sueño o despierta a Tuki.

## Build

```bash
pnpm desktop:prepare   # build + bundle sidecar
pnpm desktop:build     # Tauri + NSIS
```

En esta máquina Rust vive en `..\..\tools\rust` (no global): el build necesita
`RUSTUP_HOME=tools\rust\rustup`, `CARGO_HOME=tools\rust\cargo` y
`tools\rust\cargo\bin` en el `PATH`. `prepare-sidecar.mjs` quita el atributo de
solo lectura que heredan `public/tuki.png` y otros recursos copiados, porque
`tauri-build` falla con «Acceso denegado» al sobrescribir un recurso de solo lectura.

La clave de DeepSeek no va dentro del instalador: se configura en la app (botón **Motor**) y se
guarda cifrada con DPAPI en `%USERPROFILE%\.muta\deepseek.json`, o se pasa con `DEEPSEEK_API_KEY`.
Ollama solo es necesario si se arranca el sidecar con `MUTA_ENGINE=ollama` (motor local opcional).

## Verificado

- `muta.exe` abre.
- Sidecar en `127.0.0.1:4700`.
- `/api/health` responde `engine: deepseek` y el modelo configurado (por defecto `deepseek-chat`).
- `/api/desk` guarda horario.
- `/api/schedule/status` devuelve `inside`.
