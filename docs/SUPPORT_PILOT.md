# Piloto de soporte con Mut

## Flujo

```text
Gmail etiqueta soporte
  → Mut.infra lee
  → agrupa por threadId
  → clasifica con Qwen 3.5 9B
  → crea asignación persistente
  → Mut.<departamento> la revisa
  → humano aprueba
  → se crea un borrador en Gmail
  → humano lo envía
```

## Configuración

Variable opcional:

```text
SUPPORT_QUERY=label:soporte
```

Por defecto se usa `label:soporte`.

## API

```http
GET  /api/support/status
POST /api/support/scan
GET  /api/mut/assignments?dept=it
POST /api/mut/assignments/:id/status
POST /api/mut/assignments/:id/draft
```

## UI

En el Despacho:

**Bandeja de soporte** → escanear → seleccionar → aprobar → crear borrador.

## Verificado

- Ingesta: 8 correos leídos.
- 3 asignaciones creadas.
- 2 hilos omitidos.
- Aprobación humana: `200`.
- Borrador: implementado; el token actual no tiene `gmail.compose`, devuelve `403` hasta reconectar Google.

## Límites

- La etiqueta debe existir en Gmail.
- La ingesta automática corre cada 2 minutos mientras la app está abierta.
- No se envía nada automáticamente.
- El borrador se crea en Gmail; el envío es humano.
- Sin `gmail.compose` no hay borrador.
- La clasificación de un correo puede tardar varios segundos.
