# Muta — llegada de un nuevo empleado

## Nomenclatura

- **Despacho** — la interfaz personal del usuario.
- **Asignación** — el trabajo que `Mut.infra` envía al Mut de su departamento.

## Principio

Un empleado no entra en “Muta”. Entra en **su Mut**.

- Nuria pertenece a RRHH → entra en **`Mut.rrhh`**.
- Si pertenece a IT → entra en **`Mut.it`**.
- El departamento no lo elige el empleado: viene del directorio de la empresa.

El **mapa de agentes** es para administración, no la pantalla por defecto del empleado.

## Login

- El empleado entra con su **correo de empresa**.
- Muta resuelve el usuario, su departamento y su Mut.
- No elige departamento ni Mut.
- La sesión queda guardada en el dispositivo.
- Tras el login: si no ha hecho onboarding, onboarding; si ya lo hizo, directo a su Mut.

### Demo local

Las cuentas no se muestran en el login. Para probar:

- `nuria@aurora.es` / `muta`
- `antonio@aurora.es` / `muta`

En producción no habrá contraseñas en el frontend: SSO de la empresa.

## Antes del primer login

1. RRHH da de alta a Nuria en el sistema de personal.
2. Muta recibe el evento de alta:
   - nombre,
   - departamento,
   - rol,
   - responsable,
   - fecha de inicio.
3. Muta crea el usuario y lo asigna a `Mut.rrhh`.
4. Se envía la invitación o se habilita el SSO.
5. Si el usuario no está provisionado, no puede entrar.

## Primer login

Nuria abre Muta y ve:

```text
Nuria · RRHH
Mut.rrhh

Buenos días, Nuria.
¿En qué trabajamos?

[ Escribe una petición… ]

Hoy
3 asignaciones · 1 espera tu OK

Tu primer día
□ Revisa tus accesos
□ Lee las políticas de RRHH
□ Conoce a Tuki
```

No hay dashboard. No hay mapa de departamentos. Hay **su Mut**, su nombre y su trabajo.

## Saludo

El saludo depende de la hora:

- antes de 12:00 → “Buenos días, Nuria.”
- 12:00–20:00 → “Buenas tardes, Nuria.”
- después → “Buenas noches, Nuria.”

Y siempre la misma pregunta:

> **¿En qué trabajamos?**

## Tres estados

### 1. Tiene asignaciones pendientes

```text
Buenos días, Nuria.
Tienes 3 asignaciones. Uno espera tu aprobación.
¿En qué trabajamos?
```

Se muestran las asignaciones de `Mut.rrhh`, no los de otros departamentos.

### 2. No tiene asignaciones

```text
Buenos días, Nuria.
No hay asignaciones pendientes.
Podemos revisar un procedimiento, preparar una tarea o mirar tus accesos.
```

No se inventa trabajo.

### 3. Es su primer día

Se añade el bloque **“Tu primer día”**:

- revisar accesos,
- leer políticas,
- conocer a Tuki.

Es una guía, no un formulario obligatorio.

## Tuki

- Primero se termina el onboarding.
- Después Tuki se presenta: “Hola, Nuria. Soy Tuki.”
- Tuki es personal y opcional.
- No aparece dentro de `Mut.rrhh`.
- Se ofrece como orbe: “Tuki, tu asistente personal”.
- Si Nuria lo activa, Tuki no ve asignaciones, procedimientos ni ERP.

## Permisos

| | Nuria | Mut.rrhh | Tuki |
|---|---|---|---|
| Departamento | RRHH | RRHH | Personal |
| Asignacións de RRHH | Sí | Sí | No |
| Asignacións de IT | No | No | No |
| Datos personales | Sí | No | Sí |
| Aprobaciones | Según rol | Prepara | No |

## Reglas

- El empleado no elige su departamento.
- No puede cambiar de Mut por su cuenta.
- No ve otros departamentos.
- No hay auto-registro en empresa.
- Sin provisión, no hay acceso.
- `Mut.infra` no aparece en la pantalla del empleado.

## Decisiones

1. ¿Nuria es de **RRHH**? ¿Qué rol tiene?
2. ¿Tuki se ofrece en el primer login o solo cuando el empleado lo pide?
3. ¿El **mapa de agentes** queda solo para administración/operaciones?

Mi recomendación: Nuria en RRHH, Tuki opcional en el primer día, mapa solo para admin.


## Antonio — IT

- Empleado: **Antonio**.
- Departamento: **IT**.
- Rol: **Técnico de sistemas**.
- Entra en **`Mut.it`**.
- Onboarding específico:
  1. Accesos: ERP, correo, ticketing y consola.
  2. Políticas de IT: seguridad, accesos y cambios.
  3. Procedimientos: altas, equipos, incidencias y continuidad.
  4. Estado de sistemas: monitorización, guardias y alertas.
- Después del onboarding, Tuki se presenta y Antonio aterriza en:

> **Buenos días, Antonio.**  
> Soy Mut.it. ¿En qué trabajamos?

El selector de demo permite entrar como Nuria (RRHH) o Antonio (IT).


## Configuración del Despacho

Después del primer login, Mut recibe al empleado y le pide:

- departamento (viene del directorio);
- puesto;
- hora de inicio y fin;
- módulos: Asignaciones, KPIs, Agenda y Procedimientos.

Al guardar:

1. El Despacho queda configurado.
2. Mut empieza a trabajar.
3. Tuki se presenta.
4. Los siguientes inicios de sesión van directos al Despacho.

## Desconectar

El botón **Desconectar** del rail:

- cierra la sesión;
- libera la memoria de sesión;
- permite entrar con otro usuario;
- conserva la configuración del Despacho para el mismo usuario.

Verificado: tras desconectar, la sesión se borra y el Despacho sigue configurado; al volver a entrar no se repite la configuración.


## Programador de jornada

Mientras la app está abierta, comprueba cada 30 segundos:

- fuera del horario → modo sueño automático;
- dentro del horario → despierta a Tuki;
- si hay briefing pendiente, Tuki lo muestra al volver.

El planificador vive en el cliente. Para que funcione con la app cerrada hay que moverlo al sidecar de Tauri.


## Vinculación de Google opt-in

La cuenta de empresa puede seguir siendo Mut y, opcionalmente, vincular un Google personal para Tuki.

- Botón **Vincular Google** en la cabecera.
- Usa OAuth con los mismos scopes que la cuenta personal.
- Tuki recibe Gmail/Calendar solo si el usuario vincula.
- Mut no recibe Gmail.
- **Desvincular** borra la sesión de Google, no la cuenta de empresa.
- La vinculación es una decisión explícita del usuario.
