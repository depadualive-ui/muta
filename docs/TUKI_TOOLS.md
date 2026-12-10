# Herramientas reales de Tuki

## Principio

Tuki no recibe el correo precargado. Recibe herramientas y las ejecuta contra Google.

## Herramientas

| Herramienta | Acción |
|---|---|
| `gmail_list_recent` | Lista los últimos correos de la bandeja |
| `calendar_list_events` | Lista eventos de los próximos días |

## Flujo

1. Llega el mensaje.
2. Se elige la herramienta por intención:
   - correo, Gmail, bandeja o mensaje → Gmail;
   - calendario, agenda, reunión o evento → Calendar.
3. Se ejecuta la API real con la sesión de Google.
4. El resultado se pasa al modelo como resultado de herramienta.
5. El modelo responde con esos datos.
6. La UI muestra la traza: `GMAIL · 10`, `CALENDAR · 0`.

## Verificado

```text
consulta: cuál es mi último correo
toolCalls: gmail_list_recent, ok, count 10
respuesta: asunto, remitente y fecha reales
```

## Límites

- La herramienta se elige por reglas de intención, no por function calling del modelo.
- No hay envío ni borrado.
- No hay búsqueda arbitraria todavía; lista los últimos 10.
- Calendar filtra por días, no por hora exacta.
- Si Google falla, se devuelve `toolError` y no se inventa la respuesta.


## Búsqueda histórica

`gmail_search` acepta una consulta Gmail y un máximo de 50 resultados.

Ejemplo:

```text
revisa el histórico de correos de LinkedIn
```

Se ejecuta:

```text
gmail_search { query: "from:linkedin.com", max: 50 }
```

Prueba real: 50 correos devueltos.

Límites:

- Devuelve los 50 más recientes que casan con la consulta.
- No pagina todo el archivo histórico.
- Se puede afinar con fechas: `from:linkedin.com after:2025/01/01`.
