# Motor de modelos

Muta usa un motor LLM configurable. El valor por defecto es la **API de DeepSeek**; el motor
local con Ollama sigue disponible para desarrollo con `MUTA_ENGINE=ollama`.

## Modos

| Motor | Variables | Notas |
|---|---|---|
| DeepSeek API (por defecto) | `DEEPSEEK_API_KEY`, `DEEPSEEK_MODEL` (por defecto `deepseek-chat`), `DEEPSEEK_VISION_MODEL`, `DEEPSEEK_BASE_URL` | HTTPS a `https://api.deepseek.com/chat/completions`, formato OpenAI-compatible y `response_format: json_object` para clasificación/compromisos |
| Ollama local (opcional) | `MUTA_ENGINE=ollama`, `OLLAMA_URL`, `LOCAL_MODEL`, `LOCAL_FALLBACK`, `LOCAL_VISION` | `qwen3.5:9b-unsloth-q4_k_m` texto, `qwen3.5:4b` fallback, `qwen2.5vl:7b` visión |

## Configurar DeepSeek

- Desde la app: botón **Motor** → API key + modelo → **Guardar** / **Probar conexión**.
- La clave se guarda en `%USERPROFILE%\.muta\deepseek.json` cifrada con DPAPI (Windows).
- `DEEPSEEK_API_KEY` en el entorno tiene prioridad sobre la clave guardada.
- `GET /api/engine` devuelve estado/modelo/URL sin la clave; `POST /api/engine` guarda;
  `POST /api/engine/test` valida contra `GET /models` (no gasta tokens de chat).

## Rutas que usan el motor

- `POST /api/classify`: incidencia → `{department, procedure, confidence, reason, steps}`.
- `POST /api/tuki/chat`: chat de Tuki/Mut con herramientas de solo lectura opcionales.
- `GET /api/tuki/commitments`: extracción de compromisos con reglas + modelo.
- El borrador de soporte (`/draft`) usa el chat del modelo para redactar.
- `GET /api/health`, `GET /api/models/status`, `POST /api/models/router` y
  `POST /api/models/unload` informan del motor activo.

## Privacidad

Con DeepSeek, los textos enviados al modelo (título/descripción de incidencia, mensajes de chat y
contexto de correo/agenda incluido en el prompt) salen del equipo por HTTPS. Con
`MUTA_ENGINE=ollama` el procesamiento es local. No se simula respuesta en ninguno de los dos.
