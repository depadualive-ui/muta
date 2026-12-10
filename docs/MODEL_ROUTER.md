# Model router local

## Modelos

| Rol | Modelo |
|---|---|
| Texto | `qwen3.5:9b-unsloth-q4_k_m` |
| Fallback | `qwen3.5:4b` |
| Visión | `qwen2.5vl:7b` |

## Reglas

1. Se elige el modelo por tarea.
2. Si el modelo principal no está instalado, se usa el fallback.
3. Antes de cargar uno, se descargan los demás.
4. Solo un modelo generativo cargado a la vez.
5. Cada llamada devuelve métricas.

## API

```http
GET  /api/models/status
POST /api/models/router
POST /api/models/unload
```

### Router

```json
{ "task": "text" }
```

o:

```json
{ "task": "vision" }
```

### Estado

```json
{
  "text": "qwen3.5:9b-unsloth-q4_k_m",
  "fallback": "qwen3.5:4b",
  "vision": "qwen2.5vl:7b",
  "installed": ["..."],
  "loaded": [],
  "lastRun": {
    "model": "qwen3.5:9b-unsloth-q4_k_m",
    "tokens": 11,
    "eval_ms": 263,
    "tokens_per_second": 41.8
  }
}
```

## Medición real

Prueba en la RTX 4060:

```text
modelo: qwen3.5:9b-unsloth-q4_k_m
tokens: 11
eval: 263 ms
tokens/s: 41.8
carga: 3,2 s
```

## Límites

- 8 GB de VRAM.
- No cargar texto y visión a la vez.
- Contexto 4k.
- La carga inicial tarda varios segundos.
- El router descarga el modelo anterior, pero no fuerza la carga del nuevo hasta la llamada.


## UI

El composer de Tuki tiene selector **Texto / Visión**.

- Elige el modelo por conversación.
- Tras cada respuesta muestra tokens/s y ms.
- Texto: Qwen 9B.
- Visión: Qwen2.5-VL.
- El router descarga el modelo anterior.

Prueba real:

```text
Texto: 42,6 tok/s · 282 ms
Visión: 58 tok/s
```


## Imágenes y PDF

- Las imágenes se redimensionan a 1280 px y se envían a Qwen2.5-VL.
- El router cambia automáticamente a visión si hay imagen.
- Los PDF se procesan en el navegador con `pdfjs-dist`.
- Se extraen hasta 5 páginas y 8.000 caracteres.
- Un PDF escaneado se renderiza a imagen y lo lee Qwen2.5-VL.
- Hasta 3 páginas por PDF.

Prueba real:

```text
Imagen: 48,1 tok/s · 790 ms
Modelo: qwen2.5vl:7b
```


Prueba de PDF escaneado:

```text
preview: sí
modelo: qwen2.5vl:7b
49,4 tok/s · 1336 ms
resultado: factura de Nortena Suministros, total 1.210,00 EUR
```
