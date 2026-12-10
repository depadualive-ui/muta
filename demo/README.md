# Muta — demo de portfolio

## Archivos

| Archivo | Uso |
|---|---|
| `Muta_1.0.0_x64-setup.exe` | Instalador Windows |
| `muta-demo.mp4` | Demo de 54 s, con rótulos |
| `muta-demo.webm` | misma demo en WebM |
| `01-login.png` … `07-mut-chat.png` | Capturas |

## Qué muestra la demo

1. Login con cuenta de empresa.
2. Configuración del Despacho.
3. `Mut.it` recibe al empleado.
4. Incidencia de ERP.
5. Clasificación real con Qwen 9B local.
6. Asignación con evidencia y procedimiento.
7. Chat de Tuki.
8. Cambio a Mut y consulta de trabajo pendiente.

## Cuenta de demo

```text
antonio.padua@aurora.es
muta
```

## Instalador

- Windows 10/11 x64.
- No incluye modelos.
- Requiere Ollama y los modelos locales:

```text
qwen3.5:9b-unsloth-q4_k_m
qwen2.5vl:7b
qwen3.5:4b
```

- Google/Gmail/Calendar requiere credenciales OAuth propias.

SHA-256 del instalador:

```text
B70145883B28E4196DF4D8B3232D875F8114889DA848282DF8C973E9F22B037D
```

## Arquitectura

- React + Vite.
- Tauri 2 + sidecar Node.
- Ollama local en RTX 4060.
- Router texto/visión, fallback 4B.
- Asignaciones Mut persistentes con auditoría.
- Gmail/Calendar opt-in.

## Límites para la demo

- La demo no tiene voz; los rótulos explican el flujo.
- No hay demo pública en cloud: depende de GPU local.
- El instalador no incluye los pesos de Qwen.
- La vinculación Google no está pregrabada; se prueba en directo.
