# Tuki — contrato de capacidades

## Identidad

Tuki es el asistente **personal** del usuario. No es Mut ni forma parte de la infraestructura de la empresa.

## Misión

Quitarle al usuario trabajo repetitivo de su día:

- correo;
- agenda;
- tareas;
- preparación de información.

## Modo inicial: sugerir, no actuar

En la primera versión Tuki:

- lee;
- resume;
- ordena;
- propone.

No envía, no borra, no cancela y no modifica nada sin aprobación explícita.

## Qué puede hacer

| Capacidad | Estado inicial |
|---|---|
| Leer correo no leído | Sí, `gmail.readonly` |
| Resumir correos | Sí |
| Detectar tareas y fechas | Sí |
| Preparar respuesta | Sí, como borrador |
| Enviar correo | No; requiere aprobación |
| Leer calendario | Sí, cuando se conecte |
| Crear eventos | Solo con aprobación |
| Recordatorios | Sí |
| Briefing de mañana | Sí |
| KPIs preparados por Mut | Solo resúmenes autorizados |

## Qué no puede hacer

- Ver la infraestructura de la empresa.
- Leer el ERP, nóminas o expedientes.
- Enviar correos automáticamente.
- Borrar correos.
- Compartir datos personales con Mut.
- Actuar fuera del horario configurado.
- Inventar importes, fechas o personas.

## Límites de datos

- El correo es personal.
- Mut no recibe correos crudos.
- Tuki puede recibir de Mut un resumen agregado.
- El token de Gmail no se guarda en localStorage.
- Toda acción queda registrada.

## Flujo de mañana

1. Tuki consulta correos no leídos.
2. Agrupa por urgencia.
3. Extrae tareas y fechas.
4. Prepara un briefing corto.
5. El usuario decide qué hacer.

## Flujo de respuesta

1. El usuario pide “prepara respuesta a este correo”.
2. Tuki redacta un borrador.
3. El usuario revisa.
4. Solo entonces se envía.

## Memoria

Tuki puede recordar:

- tono preferido;
- horario;
- personas relevantes;
- temas abiertos.

No puede recordar datos de empresa sin autorización.

## Métricas

- correos resumidos;
- tareas detectadas;
- borradores aceptados;
- tiempo ahorrado estimado;
- acciones rechazadas.

## Siguiente paso

Implementar el **briefing de correo**:

- no leídos;
- prioridad;
- tareas;
- borrador de resumen.

Sin envío automático.


## Implementado: memoria y briefing

- Memoria de conversación en `~/.muta/memory/<usuario>.json`.
- Se guardan los últimos 60 mensajes.
- Al abrir Tuki, se recupera la conversación.
- Briefing automático al entrar en la cuenta personal:
  - correos sin leer;
  - cuántos requieren respuesta;
  - cuántos esperan;
  - asuntos prioritarios.
- El briefing se guarda en la memoria del usuario.

### API

```http
GET  /api/memory?user=<id>
POST /api/memory
GET  /api/tuki/briefing
```


## Implementado: compromisos

- Analiza correos recibidos y enviados.
- Detecta promesas con reglas.
- Extrae persona, asunto, fecha explícita y cita.
- No inventa fechas: si no hay, usa `sin fecha`.
- Guarda estado: `pending`, `done`, `dismissed`.
- Persiste en `~/.muta/memory/<usuario>.json`.

### API

```http
GET  /api/tuki/commitments
POST /api/tuki/commitments/status
```

### Límites

- Reglas, todavía sin Qwen.
- Solo últimos 8 no leídos y 8 enviados.
- Las fechas son texto, no eventos de calendario.


## Qwen y seguimiento

- Las reglas detectan primero.
- Si un correo no encaja, Qwen revisa los ambiguos.
- Cada compromiso conserva cita y correo de origen.
- Se puede activar **Seguimiento**.
- El briefing añade cuántos compromisos pendientes hay.

### API

```http
GET  /api/tuki/commitments
POST /api/tuki/commitments/status
POST /api/tuki/commitments/followup
```


## Implementado: cierre del día y revisión semanal

- **Cierre del día**: compromisos pendientes, correos esperando y prioridades para mañana.
- **Revisión semanal**: pendientes, hechos, descartados, personas y seguimientos.
- Ambos se guardan en memoria.
- No inventan métricas: cuentan lo que hay.

### API

```http
GET /api/tuki/close-day
GET /api/tuki/weekly
```


## Implementado: cierre automático y reuniones

- A las 18:00, si la app está abierta, se ejecuta el cierre del día una vez.
- Se guarda la fecha para no repetirlo.
- El briefing incluye las reuniones detectadas en no leídos.
- Botón **Preparación de reuniones**.

### API

```http
GET /api/tuki/meeting-prep
```

### Límite

- El cierre automático depende de que la app esté abierta.
- No hay calendario conectado: las reuniones salen del correo.


## Implementado: Google Calendar

- Scope `calendar.readonly`.
- Lee el calendario principal.
- Próximos 2 días.
- Botón **Agenda de hoy**.
- La preparación de reuniones combina correo y calendario.
- El briefing incluye los próximos eventos.

### API

```http
GET /api/tuki/calendar
```

### Límite

Hay que volver a autorizar Google para conceder el permiso de calendario.


## Implementado: aviso anticipado de conflictos

- Comprueba el calendario cada 60 segundos.
- Si un evento en conflicto empieza en los próximos 30 minutos, muestra un aviso.
- El aviso permite abrir la agenda o cerrarlo.


## Notificaciones del sistema

- Botón **Activar avisos**.
- Pide permiso al navegador/WebView.
- Si hay un conflicto en los próximos 30 minutos, además del banner, lanza una notificación.
- Solo una vez por evento y día.
- Si el sistema no soporta notificaciones, el banner sigue funcionando.


## Panel agrupado

La cuenta personal agrupa las funciones en cuatro bloques:

- Correo: Briefing, Último correo, Bandeja.
- Agenda: Hoy, Reuniones, Avisos.
- Seguimiento: Compromisos, Cierre del día, Semanal.
- Conexiones: estado de Gmail/Calendar y reconexión.

Si Calendar aparece **sin permiso**:

1. Activar Google Calendar API en el proyecto.
2. Volver a vincular Google.


## Sesión de Google persistente

- La sesión se guarda en `~/.muta/google-sessions.json` con permisos locales.
- Sobrevive al reinicio del sidecar.
- El access token se renueva con el refresh token.
- Si Gmail devuelve error, Tuki muestra el error y pide reconectar.
- Los tokens no se cifran; el archivo es local y no se sincroniza.


## Recarga de sesión

El servidor comprueba `~/.muta/google-sessions.json` si la cookie no está en memoria.
Así una sesión vinculada por otra instancia se reconoce sin reiniciar el sidecar.

Verificado el 2026-12-10:

- `google-sessions.json` con `depadua.live@gmail.com`.
- `/api/auth/google/me` → 200.
- `/api/tuki/connections` → Gmail y Calendar conectados.
- Último correo y agenda → 200.


## Restauración en la app instalada

El WebView de Tauri no comparte cookies con el navegador.
Al abrir, si `/api/auth/google/me` devuelve 401, la app llama a
`POST /api/auth/google/restore`, adopta la última sesión guardada y fija la cookie.
Es local y explícito; no sube nada a la nube.
