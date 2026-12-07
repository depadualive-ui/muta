# Guion de demo — 90 segundos

## 0:00–0:10 · Problema

**Voz:**  
“El trabajo llega por correo, ERP e incidencias. Cada departamento tiene su procedimiento. Muta lo convierte en un flujo claro.”

**Pantalla:**  
Login oscuro con el patrón original.

## 0:10–0:25 · Entrada

**Voz:**  
“Entro con mi correo de empresa. Muta me lleva a mi Mut, no a un menú de agentes.”

**Acciones:**  
- Login con `miguel@aurora.es`.
- Configurar el Despacho: Logística, 09:00–18:00.
- Guardar.

**Texto en pantalla:**  
“Despacho = mi espacio. Mut.log = mi agente.”

## 0:25–0:50 · Clasificación real

**Voz:**  
“Creo una incidencia. Mut.infra la clasifica con Qwen 9B en local.”

**Acciones:**  
- Nueva incidencia.
- “No puedo entrar al ERP tras el cambio de puesto.”
- Enviar.

**Mostrar:**  
- Qwen 9B clasificando.
- Resultado: IT, 95 %, `reset_erp_role`.
- Motivo y pasos.

**Voz:**  
“El modelo propone. Una regla corrige si es un acceso. Muta valida antes de enrutar.”

## 0:50–1:10 · Tuki

**Voz:**  
“Tuki es mi asistente personal. No ve la infraestructura: Mut le pasa solo el resumen que yo autorizo.”

**Acciones:**  
- Abrir Tuki.
- Mostrar briefing.
- Modo sueño.

**Texto en pantalla:**  
“Tuki no accede a la infraestructura.”

## 1:10–1:25 · Arquitectura

**Voz:**  
“React y Tauri. Un sidecar Node que habla con Ollama. Dos modelos: texto e imagen. Todo local.”

**Mostrar:**  
Diagrama:

```
Mut.infra → Asignación → Mut.log → Despacho → aprobación
```

## 1:25–1:30 · Cierre

**Voz:**  
“Muta no sustituye la decisión. La prepara.”

**Texto:**  
“Demo local. Modelos Qwen 9B y Qwen2.5-VL.”

## Notas de grabación

- Grabar 1600×1000.
- Usar tema oscuro.
- No mostrar datos reales.
- No decir “producción” ni “disponible online”.
- Si Qwen tarda, cortar la espera y mostrar el resultado.
