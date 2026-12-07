# Tauri v2

## Instalador

`src-tauri/target/release/bundle/nsis/Muta_1.0.0_x64-setup.exe` (~29,2 MB).

## Qué incluye

- App React + Vite.
- Sidecar Node (`muta-server.exe`) con:
  - app estática;
  - Qwen 9B (`/api/classify`);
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

El modelo y Ollama no van dentro del instalador: se instalan aparte.

## Verificado

- `muta.exe` abre.
- Sidecar en `127.0.0.1:4700`.
- `/api/health` responde con `qwen3.5:9b-unsloth-q4_k_m`.
- `/api/desk` guarda horario.
- `/api/schedule/status` devuelve `inside`.
