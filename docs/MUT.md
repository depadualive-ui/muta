# Mut — asignaciones persistentes

## Fase 1

- Archivo: `~/.muta/assignments.json`.
- Estados:
  `received → classified → assigned → in_progress → waiting → approved/rejected → closed`.
- Transiciones validadas.
- Deduplicación por título + departamento + estado abierto.
- SLA por departamento:
  - IT: 8 h
  - RRHH: 24 h
  - ATC: 4 h
  - Logística: 12 h
- Auditoría por asignación.

## API

```http
GET  /api/mut/assignments
POST /api/mut/assignments
POST /api/mut/assignments/:id/status
```

Crear:

```json
{
  "title": "...",
  "description": "...",
  "dept": "it",
  "procedure": "...",
  "confidence": 0.9,
  "reason": "...",
  "steps": ["..."],
  "actor": "Mut.infra"
}
```

Cambiar estado:

```json
{
  "status": "approved",
  "actor": "Humano"
}
```

## Integración UI

- Al crear una incidencia, Muta guarda la asignación en el servidor.
- Al aprobar/rechazar, actualiza el estado.
- Los incidentes de demo antiguos no se migran.

## Límites

- No hay UI de auditoría todavía.
- El frontend sigue usando `localStorage` como vista inmediata.
- No hay herramientas reales por departamento.


## Herramientas MCP de Mut

Plugin `mut-assignments`:

- `list_assignments` — lista por departamento.
- `get_assignment` — consulta una asignación.
- `add_note` — añade nota auditada.
- `escalate` — pasa a espera humana.

Se ejecutan desde **Plugins y MCP**, con aprobación de un solo uso.

## Fase 2: límite actual

Las herramientas trabajan sobre asignaciones locales. Para ERP, nómina, pedidos o ticketing hace falta el conector y sus credenciales. No se simulan.
