# MUTA_HOME

## Ubicación

```
%USERPROFILE%\.muta
```

Se puede cambiar con:

```
MUTA_HOME=C:\ruta\muta
```

## Estructura

```
.muta/
├── config.toml
├── skills/
├── plugins/
├── sessions/
└── logs/
```

### config.toml

```toml
[muta]
name = "Muta"
version = "0.1"

[models]
text = "qwen3.5:9b-unsloth-q4_k_m"
vision = "qwen2.5vl:7b"

[skills]
directories = [
  "C:/Users/.../.muta/skills",
  "C:/SubstanzeHouse/muta-v2/.agents/skills"
]
```

## Skills

Cada skill es una carpeta con `SKILL.md`:

```
~/.muta/skills/mi-skill/SKILL.md
```

Formato:

```markdown
---
name: mi-skill
description: Qué hace y cuándo usarla
---

# Instrucciones

...
```

El cargador:

- lee `name` y `description` del frontmatter;
- conserva el cuerpo;
- descubre skills del proyecto y del home;
- una skill del home sustituye a una del proyecto con el mismo `id`.

## API

### Estado del home

```http
GET /api/home
```

```json
{
  "home": "C:\\Users\\ajdep\\.muta",
  "skills": 1,
  "config": "C:\\Users\\ajdep\\.muta\\config.toml"
}
```

### Listar skills

```http
GET /api/skills
```

No incluye el cuerpo completo.

### Ver una skill

```http
GET /api/skills/modern-web-guidance
```

Incluye `body`.

### Recargar

```http
POST /api/skills/reload
```

## Estado actual

Descubierta:

- `modern-web-guidance` desde el proyecto.

## Límites

- La UI de skills ya está en Tuki: botón **Skills**.
- Puedes activar una skill para la conversación.
- No hay ejecución automática de skills.
- No hay permisos por skill.
- No hay marketplace.

## Siguiente paso

- Panel de skills en Muta.
- Activar una skill para Tuki.
- Permisos y auditoría.
