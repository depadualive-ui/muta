# Muta

**Un caso de estudio de IA local: dos agentes, una frontera clara y una decisión humana.**

Muta es una webapp local-first para delegar trabajo recurrente. `Mut` es el agente de la empresa y prepara casos con evidencia. `Tuki` es el asistente personal y solo accede a correo/agenda con permiso. No comparten datos.

- Landing: **https://substanze.ai**
- Demo pública: **https://muta-demo.pages.dev/?demo=company**
- App local real: Tauri + sidecar Node + Ollama

> La demo pública usa una API simulada con datos ficticios para que cualquiera pueda probar el flujo sin Gmail, sin claves y sin GPU. El código del servidor real y la integración local también están en este repositorio.

![Muta · demo de empresa](docs/screenshots/muta-demo.png)

## Qué demuestra

- Arquitectura de agentes con límites explícitos entre empresa y persona.
- Clasificación con **Qwen 3.5 9B** local y salida JSON estructurada.
- Reglas híbridas que corrigen al modelo cuando la clasificación no cuadra.
- **Qwen2.5-VL 7B** probado con extracción de documentos.
- Tauri 2 + sidecar Node + React/Vite.
- Bandeja de soporte Gmail con aprobación humana y borradores, nunca envío automático.
- Scheduler, briefing y memoria local.
- Diseño propio ES/EN, tema claro/oscuro y una demo pública separada.

## Arquitectura

```text
React + Vite
   │
   ├── Tauri (Windows)
   │     └── sidecar Node :4700
   │           ├── /api/classify   → Qwen 3.5 9B
   │           ├── /api/mut/*      → asignaciones y auditoría
   │           ├── /api/support/*  → Gmail + aprobación
   │           ├── /api/tuki/*     → correo, agenda, briefing
   │           └── /api/memory     → memoria local
   │
   └── Ollama :11434
         ├── qwen3.5:9b-unsloth-q4_k_m
         └── qwen2.5vl:7b
```

El modelo **propone**; Muta **valida**. Si una incidencia de acceso/ERP/VPN llega como RRHH, una regla la corrige a IT y deja el motivo. El modelo no ejecuta permisos ni envía correos.

## La demo pública

`https://muta-demo.pages.dev/?demo=company`

Es una demo interactiva de la interfaz y del flujo:

- Mut.IT con incidencias de ejemplo.
- Bandeja de soporte con dos casos ficticios.
- Tuki con correo y agenda simulados.
- Aprobación y borrador de respuesta.
- Aviso visible: **MODO DEMO · DATOS FICTICIOS**.

La API de esa demo está simulada en `_worker.js`. No usa Ollama, Gmail ni credenciales. Sirve para enseñar el producto sin depender de una máquina encendida.

## App local

### Requisitos

- Node 20+
- pnpm
- Ollama
- Modelo de texto:

```bash
ollama pull qwen3.5:9b-unsloth-q4_k_m
```

### Desarrollo

```bash
pnpm install
pnpm build
pnpm start
```

Abre `http://127.0.0.1:4700/`.

### Tauri

```bash
pnpm desktop:prepare
pnpm desktop:build
```

El instalador queda en `src-tauri/target/release/bundle/nsis/`.

## Cuentas locales de demostración

| Usuario | Correo | Contraseña | Mut |
|---|---|---|---|
| Nuria | `nuria@aurora.es` | `muta` | Mut.rrhh |
| Antonio | `antonio@aurora.es` | `muta` | Mut.it |
| Miguel | `miguel@aurora.es` | `muta` | Mut.log |

Es autenticación local de demostración. En producción sería SSO de empresa.

También existe el acceso `?demo=company` y `?demo=1` para la demo ficticia.

## Estado y límites

- Prototipo funcional, no un SaaS.
- Sin SSO, base de datos ni multiusuario real.
- Sin RAG de procedimientos.
- Sin conectores ERP.
- La visión está probada, no integrada en toda la UI.
- El bilingüe es parcial.
- Sin evaluación sistemática todavía.

Más detalle de QA: [`docs/QA_DEMO.md`](docs/QA_DEMO.md).

Seguridad y límites: [`docs/SECURITY.md`](docs/SECURITY.md).

## Privacidad

- Los modelos reales corren en local.
- No se suben correos, sesiones de Google ni claves al repositorio.
- `.env`, `google-oauth.json`, sesiones y binarios están ignorados.
- La demo pública no contiene datos reales.

## Licencia

Código visible para revisión de portafolio. **Todos los derechos reservados.** No se concede permiso de uso, copia, modificación, distribución, explotación comercial ni despliegue como servicio sin autorización escrita.

Ver [`LICENSE`](LICENSE).
