# Muta

Webapp local-first de agentes empresariales. El empleado entra en su **Despacho**, `Mut.infra` clasifica el trabajo y lo envía al **Mut de su departamento**. Tuki es el asistente personal.

> Estado: demo funcional local. No es un producto SaaS y no hay demo pública todavía.

## Qué demuestra

- Arquitectura de agentes con límites claros.
- Qwen 3.5 9B local para clasificación con JSON estructurado.
- Reglas híbridas que corrigen al modelo.
- Qwen2.5-VL 7B probado con extracción de facturas.
- Tauri 2 + sidecar Node.
- Scheduler y briefing en el sidecar.
- Privacidad: los modelos corren en local; nada sale a la nube.
- Diseño propio: ES/EN y tema claro/oscuro.

## Capturas

| Pantalla | Imagen |
|---|---|
| Login oscuro con patrón original | `shot-pattern-dark.png` |
| Login claro | `shot-login.png` |
| Configuración del Despacho | `shot-desk-setup.png` |
| Clasificación real con Qwen | `shot-qwen-classify.png` |
| Mut.log de Miguel | `shot-miguel.png` |
| Tuki en segundo plano | `shot-sleep.png` |
| Briefing de Tuki | `shot-briefing.png` |

## Arquitectura

```
React + Vite
   │
   ├── Tauri (Windows)
   │     └── sidecar Node :4700
   │           ├── /api/classify   → Qwen 3.5 9B
   │           ├── /api/briefing   → briefing persistido
   │           ├── /api/desk       → horario
   │           └── /api/schedule   → dentro/fuera
   │
   └── Ollama :11434
         ├── qwen3.5:9b-unsloth-q4_k_m
         └── qwen2.5vl:7b
```

## Decisión importante

El modelo **propone**; Muta **valida**.

Si Qwen clasifica una incidencia de acceso/ERP/VPN como RRHH, una regla la corrige a IT y deja el motivo. El modelo no decide permisos ni ejecuta acciones.

## Arranque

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

Instalador:

`src-tauri/target/release/bundle/nsis/Muta_1.0.0_x64-setup.exe`

## Acceso de demo

El login no muestra usuarios.

| Usuario | Correo | Contraseña | Mut |
|---|---|---|---|
| Nuria | `nuria@aurora.es` | `muta` | Mut.rrhh |
| Antonio | `antonio@aurora.es` | `muta` | Mut.it |
| Miguel | `miguel@aurora.es` | `muta` | Mut.log |

Es autenticación local de demostración. En producción sería SSO.

## Qué está verificado

- Login y sesión local.
- Configuración del Despacho.
- Clasificación real con Qwen 9B.
- Corrección híbrida a IT.
- Factura real extraída con Qwen2.5-VL.
- Scheduler y briefing en el sidecar.
- Instalador Tauri que arranca su sidecar.
- Tema oscuro y patrón original.

## Límites

- No hay demo pública.
- No hay SSO, base de datos ni multiusuario real.
- No hay RAG de procedimientos.
- No hay conectores ERP/correo.
- La visión está probada, no integrada en la UI.
- El bilingüe es parcial.
- No hay evaluación sistemática todavía.

## Licencias

Ver `THIRD_PARTY_NOTICES.md`. El modelo no se distribuye con el instalador.
