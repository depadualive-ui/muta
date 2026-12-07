# Third-party notices — Muta

> Este documento debe revisarse antes de distribuir el instalador.
> No es asesoría legal.

## Muta

Copyright (c) 2026 Substanze House. Todos los derechos reservados.
Licencia de evaluación: ver `LICENSE`.

## Modelos

### Texto

**Qwen 3.5 9B** (Alibaba Cloud), cuantizado como `qwen3.5:9b-unsloth-q4_k_m`.

### Visión

**Qwen2.5-VL-7B-Instruct** (8,3B), Q4_K_M, licencia **Apache License**.
Instalado como `qwen2.5vl:7b`; verificado con `ollama show`.
No se incluye en el repositorio ni en el instalador.


- El modelo **no se incluye** en el repositorio ni en el instalador.
- Se instala aparte con Ollama.
- La licencia exacta debe verificarse en la model card de la versión y del
  cuantizador antes de distribuirlo comercialmente.
- No se usa la marca Qwen como marca de Muta.
- Muta no está afiliada ni patrocinada por Alibaba Cloud.

Atribución recomendada:

> Motor Muta, basado en Qwen 3.5 9B. Qwen es una marca de Alibaba Cloud.

## Runtime

| Componente | Licencia |
|---|---|
| Ollama | MIT |
| llama.cpp | MIT |
| Node.js | MIT |
| Tauri | MIT / Apache-2.0 |
| React | MIT |
| Vite | MIT |
| esbuild | MIT |
| TypeScript | Apache-2.0 |

## Tipografía

**Space Grotesk** — SIL Open Font License 1.1.

## Imágenes

Los renders de Mut y Tuki son recursos del proyecto. No se distribuyen como
open source ni como parte de una licencia de modelo.

## Datos

- No se entrena con datos de empresa sin permiso.
- Los procedimientos y políticas van en la biblioteca/RAG, no en los pesos.
- Los casos usados para evaluación deben anonimizarse.
