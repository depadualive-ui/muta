# Plugins y MCP

## Estructura

```
~/.muta/plugins/mi-plugin/
├── plugin.json
└── server.mjs
```

O en el proyecto:

```
plugins/mi-plugin/
```

## plugin.json

```json
{
  "name": "mi-plugin",
  "version": "0.1.0",
  "description": "Qué aporta",
  "mcpServers": {
    "server": {
      "command": "node",
      "args": ["server.mjs"],
      "cwd": "."
    }
  }
}
```

También se admite `.mcp.json`:

```json
{
  "mcpServers": {
    "server": {
      "command": "node",
      "args": ["server.mjs"]
    }
  }
}
```

## API

```http
GET  /api/plugins
GET  /api/mcp/tools?plugin=muta-echo&server=echo
POST /api/mcp/approve
POST /api/mcp/call
```

### Aprobación

```http
POST /api/mcp/approve
```

```json
{
  "plugin": "muta-echo",
  "server": "echo",
  "tool": "echo",
  "args": { "text": "Hola" }
}
```

Devuelve un `approvalId` válido **2 minutos y un solo uso**.

Después:

```http
POST /api/mcp/call
```

```json
{
  "plugin": "muta-echo",
  "server": "echo",
  "tool": "echo",
  "approvalId": "..."
}
```

Reutilizar el token devuelve 403.

Llamada:

```json
{
  "plugin": "muta-echo",
  "server": "echo",
  "tool": "echo",
  "args": { "text": "Hola" }
}
```

## Seguridad

- Descubrir y listar no ejecuta herramientas.
- `tools/call` exige aprobación explícita de un solo uso.
- El proceso se lanza con `cwd` del plugin.
- Timeout de 12 s.
- El proceso se mata al terminar.
- Hay aprobación de un solo uso por llamada.
- El permiso `deny` bloquea la herramienta.

## Plugin de ejemplo

`plugins/muta-echo`:

- MCP `echo`.
- Herramienta `echo`.
- Devuelve el texto recibido.

## Límites

- Sin marketplace.
- Sin firmas.
- Permisos básicos en `plugin.json` (`allow`, `prompt`, `deny`).
- Sin UI para instalar plugins.
- Sin aislamiento de proceso más allá del sandbox del sidecar.

## Siguiente paso

- Permisos por herramienta.
- Aprobación humana antes de `tools/call`.
- Instalación desde carpeta o marketplace.
