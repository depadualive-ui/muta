# Chat de Muta basado en DSH

## Evidencia REA

- Operación: `analyze_javascript_application`.
- Artefacto: árbol extraído de `DeepSeek Harness/resources/app.asar`.
- Archivos analizados:
  - `ChatView.tsx`
  - `MessageItem.tsx`
  - `UserContent.tsx`
- Evidence: `ev_6e3e5c79f87a2af99da379e961e87b9510fb68462e06ed34a3f31b9b1e45d5af`.
- Padre: `ev_6c3ca5dfbe517db5d436de4dd6fe013e6a33594cf17ff316ae6d6c72969b073f`.
- Cobertura: 3 fuentes analizadas; 16.085 archivos fuera del alcance seleccionado.
- Límite: análisis estático; no observa ejecución.

## Patrón observado

- Transcript centrado, columna de 748 px.
- Composer con ancho máximo de 780 px.
- Separación de 12–16 px entre bloques.
- Mensaje de usuario alineado a la derecha, máximo 70,2 %.
- Texto base de 14 px con 24 px de interlineado.
- Respuestas del asistente sin caja.
- Composer en tarjeta redondeada, texto arriba y herramientas abajo.
- Scroll del transcript independiente; composer fijo al fondo.

## Implementación en Muta

- `chat-thread` con 812 px de caja y 32 px de padding: 748 px útiles.
- Burbuja de usuario al 70,2 % y 16 px de radio.
- Sin etiquetas de rol por mensaje.
- Sin borde ni fondo en respuestas.
- Composer en tarjeta con el input arriba y la barra de herramientas abajo.
- Autoscroll al último mensaje.
- Se mantienen adjuntos, visión y selector Texto/Visión.

## Diferencias deliberadas

- No se copia el código de DSH; solo el patrón visual.
- No hay razonamiento colapsable, navegador de turnos ni streaming.
- El header de Muta conserva Tuki/Mut, Skills y Plugins.
