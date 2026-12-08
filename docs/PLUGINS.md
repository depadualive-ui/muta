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
POST /api/mcp/call
```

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
- `tools/call` solo se ejecuta desde una acción explícita.
- El proceso se lanza con `cwd` del plugin.
- Timeout de 12 s.
- El proceso se mata al terminar.
- No hay aprobación por herramienta todavía.

## Plugin de ejemplo

`plugins/muta-echo`:

- MCP `echo`.
- Herramienta `echo`.
- Devuelve el texto recibido.

## Límites

- Sin marketplace.
- Sin firmas.
- Sin permisos por herramienta.
- Sin UI para instalar plugins.
- Sin aislamiento de proceso más allá del sandbox del sidecar.

## Siguiente paso

- Permisos por herramienta.
- Aprobación humana antes de `tools/call`.
- Instalación desde carpeta o marketplace.
