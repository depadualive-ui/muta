# Estabilidad del flujo

## Comando

```bash
pnpm test:smoke
```

Con el sidecar arrancado en `http://127.0.0.1:4700`.

Opcional:

```bash
MUTA_URL=http://127.0.0.1:4700 pnpm test:smoke
```

## Qué cubre

- Espera a que el sidecar arranque.
- Salud del sidecar y modelo cargado.
- Guardar y consultar horario.
- Rechazo de horas inválidas con 400.
- Crear briefing, leerlo y marcarlo como leído.
- Clasificación real con Qwen 9B en cuatro casos.
- Validación de departamento, confianza y pasos.

## Resultado

Ejecutado el 2026-12-07:

```
PASS  sidecar disponible
PASS  health
PASS  schedule: guardar y consultar
PASS  schedule: entrada inválida devuelve 400
PASS  briefing: crear, leer y marcar leído
PASS  classify 1: ERP → it 95% 3263 ms
PASS  classify 2: nómina → rrhh 100% 1826 ms
PASS  classify 3: VPN → it 100% 1964 ms
PASS  classify 4: pedido → log 95% 2270 ms

9/9 PASS
```

## Fallo encontrado y corregido

El test de entrada inválida falló al principio:

```
Expected 400, got 200
```

El servidor validaba el formato `99:99` pero no el rango. Se corrigió para aceptar solo `00–23:00–59`.

Esto queda documentado a propósito: el test encontró un fallo real antes de una demo.

## Límites

- Requiere Ollama y Qwen 9B.
- Prueba la API, no la UI completa.
- No es una prueba de carga.
- La latencia varía según si el modelo está cargado.

## Siguiente

- Añadir los mismos casos a un set de evaluación con etiquetas.
- Medir precisión, no solo que responda.
- Incluir una prueba E2E de UI.
