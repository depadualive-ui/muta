# QA para la demo de Muta

Fecha: 2026-12-11
Entorno: build 1.0.5, Chromium/Edge, servidor aislado en `127.0.0.1:4701`.

## Resultado

| Flujo | Resultado |
|---|---|
| Login de empresa | Pasa |
| Onboarding del Despacho | Pasa |
| Tema azul oscuro | Pasa |
| Mi Mut · RRHH | Pasa |
| Asignaciones | Pasa; abre vista propia |
| Procedimientos | Pasa; abre vista propia |
| Bandeja de soporte | Pasa; el panel abre |
| Incidencia ERP con IT | Pasa; Mut la enruta a IT y abre el detalle |
| Botón Aprobar | Presente |
| Chat de Tuki | Pasa; respuesta real con Qwen |
| Chat personal con datos saneados | Pasa |
| Móvil 390 px | Sin overflow (`scrollWidth = 390`) |

## Fallo encontrado

El clasificador devolvió:

```text
Qwen 9B no disponible: fetch failed
```

No era un bug de Muta: **Ollama estaba parado**. Al arrancarlo, la clasificación volvió a funcionar.

## Condiciones para la demo

1. **Ollama encendido** antes de abrir la app.
2. **Google vinculado** para la bandeja de soporte.
3. **Gmail con etiqueta `soporte`** y correos dentro.
4. **`gmail.compose`** concedido para crear el borrador; si no, devuelve `403`.
5. Cerrar el sidecar anterior antes de instalar otra versión.
6. Empezar con una sesión limpia o cerrar la sesión personal guardada.

## Comportamiento correcto que puede parecer un fallo

- Si Mut clasifica una incidencia como IT y el usuario es RRHH, no se abre en su Despacho. Es la separación por departamento.
- Los `401` de `/api/auth/google/me` son normales si no hay Google vinculado.
- Un escaneo de soporte con etiqueta vacía devuelve `found: 0`.
- Sin `gmail.compose`, el borrador muestra error; el envío nunca es automático.

## Veredicto

La app es **fiable para una demo controlada** si se preparan Ollama, Google, etiqueta y permisos. No la presentaría como un producto listo para producción sin esos pasos.

## Modo demo ficticio

La app incluye un acceso de revisión sin Gmail ni credenciales:

- `/?demo=company` → Mut + Tuki con datos sintéticos.
- `/?demo=1` → Tuki personal con datos sintéticos.
- Las tres piezas de correo y los dos eventos son inventados.
- No se guarda memoria de conversación en modo demo.
- El escaneo de soporte en demo no crea asignaciones reales.
- El badge inferior izquierdo indica `MODO DEMO · DATOS FICTICIOS`.

Verificado en `127.0.0.1:4702` con un `MUTA_HOME` limpio: login, botón de demo, carga de empresa y chat con Gmail sintético.
