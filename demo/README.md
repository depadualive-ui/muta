# Muta â€” demo de portfolio

## Archivos

| Archivo | Uso |
|---|---|
| `Muta_1.0.0_x64-setup.exe` | Instalador Windows |
| `muta-demo.mp4` | Demo de 54 s, con rÃ³tulos |
| `muta-demo.webm` | misma demo en WebM |
| `01-login.png` â€¦ `07-mut-chat.png` | Capturas |

## QuÃ© muestra la demo

1. Login con cuenta de empresa.
2. ConfiguraciÃ³n del Despacho.
3. `Mut.it` recibe al empleado.
4. Incidencia de ERP.
5. ClasificaciÃ³n real con Qwen 9B local.
6. AsignaciÃ³n con evidencia y procedimiento.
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
6C772678DE75EDC23BF44E11D4009FB6E10F498B206BEB723BE7EEFA1EEAA5D8
```

## Arquitectura

- React + Vite.
- Tauri 2 + sidecar Node.
- Ollama local en RTX 4060.
- Router texto/visiÃ³n, fallback 4B.
- Asignaciones Mut persistentes con auditorÃ­a.
- Gmail/Calendar opt-in.

## LÃ­mites para la demo

- La demo no tiene voz; los rÃ³tulos explican el flujo.
- No hay demo pÃºblica en cloud: depende de GPU local.
- El instalador no incluye los pesos de Qwen.
- La vinculaciÃ³n Google no estÃ¡ pregrabada; se prueba en directo.
