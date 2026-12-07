# Case study — Muta

## Problema

En una empresa, el trabajo llega por correo, ERP, incidencias y mensajes. Cada departamento tiene procedimientos distintos y el empleado no siempre sabe a quién corresponde. Los asistentes genéricos no pueden ver datos internos ni ejecutar acciones sin control.

## Hipótesis

Un agente de infraestructura puede clasificar y enrutar el trabajo, manteniendo al humano en la aprobación y sin sacar datos de la empresa.

## Arquitectura

```
Mut.infra
  → clasifica
  → crea Asignación
  → Mut.<departamento>
  → Despacho del empleado
  → aprobación humana
```

Tuki es un asistente personal separado. No accede a la infraestructura; Mut le pasa resúmenes autorizados.

## Decisiones

### 1. Local-first
Los modelos corren en Ollama. El instalador no incluye el modelo. Motivo: privacidad y control; coste zero de API.

### 2. Dos modelos
- Qwen 3.5 9B para texto y razonamiento.
- Qwen2.5-VL 7B para imagen.
Motivo: un solo modelo no cubre bien ambas tareas en 8 GB de VRAM.

### 3. Reglas híbridas
El modelo propone el departamento; una regla corrige accesos/ERP/VPN a IT. Motivo: Qwen clasificó un acceso al ERP como RRHH por ver “cambio de puesto”.

### 4. Sidecar
Tauri arranca un Node sidecar con la app, la API y el scheduler. Motivo: el navegador no debe hablar directamente con Ollama ni guardar credenciales.

## Pruebas realizadas

- Clasificación real: “No puedo entrar al ERP tras el cambio de puesto” → IT, 95 %, procedimiento `reset_erp_role`.
- Factura 1200×800 → proveedor, número, fecha, base, IVA y total correctos con Qwen2.5-VL.
- Scheduler: `/api/schedule/status` devuelve `inside:false` con horario de prueba.
- Briefing: persistido en `%USERPROFILE%\.muta-v2\briefings.json`.
- Instalador: arranca sidecar y `/api/health` responde con el modelo.

## Lo que falta

- Evaluación con 20–50 casos etiquetados.
- RAG de procedimientos.
- Integración de visión en la UI.
- SSO, base de datos y conectores.
- Demo pública.

## Aprendizaje

La parte difícil no es llamar al modelo. Es definir límites, validar la salida y evitar que el modelo tenga autoridad sobre permisos o dinero.

## Qué demuestra

- Diseño de agentes y contratos.
- Integración de modelos locales.
- Salida estructurada y validación.
- Empaquetado Tauri con sidecar.
- Privacidad por diseño.
- Capacidad de reconocer y corregir un fallo del modelo.
