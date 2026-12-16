# Muta · Islas

**Un caso de estudio de IA y agentes: dos agentes, una frontera clara y una decisión humana.**

Muta es una webapp para delegar trabajo recurrente. `Mut` es el agente de la empresa y prepara casos con evidencia. `Tuki` es el asistente personal y solo accede a correo/agenda con permiso. No comparten datos.

- Landing: **https://substanze.ai**
- Demo pública: **https://muta-demo.pages.dev/?demo=company**
- App local real: Tauri + sidecar Node + **DeepSeek API** (Ollama local opcional)

> La demo pública usa una API simulada con datos ficticios para que cualquiera pueda probar el flujo sin Gmail, sin claves y sin GPU. El código del servidor real y la integración local también están en este repositorio.

![Muta · demo de empresa](docs/screenshots/muta-demo.png)

## Web y demo de Islas

La carpeta [web](web/) contiene el sitio estático de [Substanze.ai](https://substanze.ai/). Abre [index.html](web/index.html) en un navegador y pulsa **Música** para escuchar «Baile en las islas». La portada genera la música con Web Audio y la pausa al abrir la película.

La aplicación y la demo comparten los componentes de [src](src/). Para probar la demo con datos ficticios, usa Node.js 22 o superior y pnpm 9.15.9 desde la raíz del repositorio.

~~~sh
pnpm install --frozen-lockfile
pnpm run build:demo
pnpm run preview:demo
~~~

Abre [Mut para empresas](http://127.0.0.1:4711/?demo=company) o [Tuki personal](http://127.0.0.1:4711/?demo=personal). Para generar el HTML sin conexión ejecuta `pnpm run build:portable`.

Los despliegues son independientes. Publica el contenido de `web/` en el sitio principal y el de `demo-pages/` en la demo de Cloudflare Pages. La API simulada se encuentra en [showcase](showcase/).

## Qué demuestra

- Arquitectura de agentes con límites explícitos entre empresa y persona.
- **Motor LLM configurable**: DeepSeek API por defecto (OpenAI-compatible, `chat/completions`) con salida JSON estructurada; Ollama local disponible con `MUTA_ENGINE=ollama`.
- Reglas híbridas que corrigen al modelo cuando la clasificación no cuadra.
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
   │           ├── /api/classify   → DeepSeek API
   │           ├── /api/tuki/chat  → DeepSeek API
   │           ├── /api/mut/*      → asignaciones y auditoría
   │           ├── /api/support/*  → Gmail + aprobación
   │           ├── /api/tuki/*     → correo, agenda, briefing
   │           ├── /api/engine     → clave/modelo del motor (cifrada con DPAPI)
   │           └── /api/memory     → memoria local
   │
   └── https://api.deepseek.com  (por defecto)
       (opcional: Ollama local con MUTA_ENGINE=ollama)
```

El modelo **propone**; Muta **valida**. Si una incidencia de acceso/ERP/VPN llega como RRHH, una regla la corrige a IT y deja el motivo. El modelo no ejecuta permisos ni envía correos.

## El motor: DeepSeek API

- En la app, botón **Motor** (login y cabecera): pega la API key, elige modelo (`deepseek-chat` por defecto) y pulsa **Probar conexión**.
- La clave se guarda en `%USERPROFILE%\.muta\deepseek.json` cifrada con DPAPI (usuario de Windows) y nunca se devuelve al navegador.
- Alternativa: variable de entorno `DEEPSEEK_API_KEY` (tiene prioridad) y opcionales `DEEPSEEK_MODEL`, `DEEPSEEK_VISION_MODEL`, `DEEPSEEK_BASE_URL`.
- Sin clave, la demo y la UI funcionan, pero clasificar/chat/compromisos devuelven un error explícito; no se simula la API.
- Datos que se envían: los textos de la incidencia, conversación o correos que se incluyan en el prompt. No se envía la clave a terceros ni el sidecar expone `apiKey`.

## Gmail y Calendar

- El instalador privado de escritorio puede incluir `google-oauth.json` como recurso (`runtime/google-oauth.json`), de modo que Gmail/Calendar funcionan sin copiar archivos. El archivo está ignorado por Git y no se publica en el repositorio.
- Para desarrollo o para usar otro cliente OAuth, coloca tu `google-oauth.json` en `%USERPROFILE%\.muta\google-oauth.json` (tiene prioridad sobre el recurso incluido).
- La redirect URI registrada en Google Cloud es `http://127.0.0.1:4700/api/auth/google/callback`; si la app está en modo testing, añade tu cuenta como test user y habilita Gmail API + Google Calendar API.

## La demo pública

`https://muta-demo.pages.dev/?demo=company`

Es una demo interactiva de la interfaz y del flujo:

- Mut.IT con incidencias de ejemplo.
- Bandeja de soporte con dos casos ficticios.
- Tuki con correo y agenda simulados.
- Aprobación y borrador de respuesta.
- Aviso visible: **MODO DEMO · DATOS FICTICIOS**.

La API de esa demo está simulada en `_worker.js`. No usa DeepSeek, Gmail ni credenciales. Sirve para enseñar el producto sin depender de una máquina encendida.

## App local

### Requisitos

- Node 20+
- pnpm
- Una API key de DeepSeek
- Ollama solo si se usa el motor local opcional (`MUTA_ENGINE=ollama`)

### Desarrollo

```bash
pnpm install
pnpm build
DEEPSEEK_API_KEY=sk-... pnpm start
```

Abre `http://127.0.0.1:4700/`. Sin variable de entorno, configura la clave desde el botón **Motor**.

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
- El motor por defecto requiere internet y clave de DeepSeek; el modo local con Ollama es opcional y depende de VRAM/disco.
- Visión: solo si el modelo de DeepSeek configurado o el modelo local la soportan.
- El bilingüe es parcial.
- Sin evaluación sistemática todavía.

Más detalle de QA: [`docs/QA_DEMO.md`](docs/QA_DEMO.md).

Seguridad y límites: [`docs/SECURITY.md`](docs/SECURITY.md).

## Privacidad

- Por defecto, las peticiones de IA (clasificación, chat, compromisos) salen a la API de DeepSeek por HTTPS.
- Gmail/Calendar solo se consultan si el usuario vincula Google y lo pide en el chat; el correo/agenda no se envía a DeepSeek salvo como contexto dentro del prompt cuando se usa esa herramienta.
- La clave de DeepSeek se guarda cifrada con DPAPI en Windows.
- No se suben correos, sesiones de Google ni claves al repositorio.
- `.env`, `google-oauth.json`, sesiones y binarios están ignorados.
- La demo pública no contiene datos reales.

## Licencia

Código visible para revisión de portafolio. **Todos los derechos reservados.** No se concede permiso de uso, copia, modificación, distribución, explotación comercial ni despliegue como servicio sin autorización escrita.

Ver [`LICENSE`](LICENSE).
