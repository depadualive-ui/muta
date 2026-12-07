# Muta — bases del producto

> Documento canónico. Si algo contradice esto, está mal.
> Sustituye a las definiciones anteriores de `TUKI.md` y `PERSONAL-MUTS.md`.

## Nomenclatura canónica

- **`Mut.infra`** — el Mut raíz de infraestructura. Recibe incidencias y crea **asignaciones**.
- **`Mut.rrhh`**, **`Mut.it`**, **`Mut.atc`**, **`Mut.log`** — Muts de departamento.
- **Asignación** — orden de trabajo que `Mut.infra` envía a un Mut de departamento.
- **Tuki** — asistente personal; no es un Mut y no ve la empresa.

## 1. Las cuatro piezas

| Pieza | Qué es | Qué no es |
|---|---|---|
| **Muta** | La app donde viven los agentes. Identidad, permisos, conectores, memoria compartida, auditoría. | No es un agente. No es una bandeja de casos. |
| **Mut** | Agente de IA de empresa. Conectado a la infraestructura y a un departamento. Ordena trabajo, aplica normativa, detecta desviaciones y propone mejoras. | No es un chatbot. No es un revisor de CSV. |
| **Tuki** | Asistente personal de cada usuario. Conversacional, con memoria, proactivo, estilo Dots. Vive contigo. | **No es un Mut.** No es “el Mut personal”. No ve la infraestructura de la empresa. |
| **Departamento** | Unidad de la empresa: RRHH, ATC, Logística, IT. Tiene sistemas, normativa y aprobadores. | No es un agente. |

## 2. Muta

Muta es el **entorno**:

- Da de alta agentes.
- Define identidad y permisos.
- Conecta sistemas.
- Guarda memoria y auditoría.
- Separa el espacio de empresa del espacio personal.

La pantalla de Muta no debe ser un dashboard de métricas ni una cola de casos.
Debe responder: **¿qué agentes viven aquí, para qué departamento, qué están haciendo y qué necesitan de mí?**

## 3. Mut

Un Mut pertenece a **un departamento** y trabaja sobre **procesos** de ese departamento.

```
Departamento (RRHH)
└── Mut de RRHH
    ├── proceso: cierre de nómina
    ├── proceso: altas y bajas
    └── proceso: ausencias
```

El Mut:

1. **Observa** la infraestructura autorizada.
2. **Ordena** el trabajo: prioridades, excepciones, bloqueos.
3. **Aplica la normativa** de la empresa y cita la norma.
4. **Propone** soluciones y mejoras de flujo.
5. **Pide aprobación** cuando la acción tiene riesgo.
6. **Registra** qué hizo, con qué dato y quién aprobó.

No es un agente por caso. Un caso es una **salida** del Mut, no su identidad.

## 4. Tuki

Tuki es otro tipo de agente:

- Es **personal**, no de empresa.
- Conversa, recuerda, sugiere, acompaña.
- Estilo **Dots**: presencia constante, conversación natural, memoria, iniciativa.
- Conecta correo, WhatsApp, calendario y notas **del usuario**.
- Puede llamarle, resumirle el día, proponerle ideas.
- No entra en la infraestructura de la empresa.
- No aprueba casos de Mut.

Tuki no es una página del menú. Es una **capa personal** que se invoca desde cualquier sitio.

## 5. Separación dura

| | Mut | Tuki |
|---|---|---|
| Dueño | Departamento | Usuario |
| Datos | Infraestructura de empresa | Datos personales |
| Memoria | Política y procesos | Preferencias y vida |
| Aprueba | Responsable del departamento | El propio usuario |
| Presencia | Consola del departamento | Capa personal |

Nunca se mezclan. Ni datos, ni memoria, ni permisos, ni interfaz.

## 6. Qué falla en el diseño actual

- Muta parece una app de casos, no un entorno de agentes.
- Mut parece un revisor de nómina, no un operador de departamento.
- Tuki aparece como una página y un onboarding, no como una presencia.
- “Crea tu Tuki” y “Muta empresa” parecen dos productos.
- Los casos ocupan el centro; deberían ser una consecuencia.

## 7. Nuevo modelo de interfaz

### A. Muta Home

No es un dashboard. Es un **mapa vivo de agentes**:

- Departamentos con sus Muts.
- Estado: observando, proponiendo, esperando aprobación, bloqueado.
- Qué necesita el usuario.
- Acceso a Tuki como capa aparte.

### B. Consola de Mut

Un espacio por departamento:

- Conversación con el Mut.
- Trabajo vivo: procesos, excepciones, prioridades.
- Normativa aplicada.
- Propuestas de mejora.
- Aprobaciones.
- Trazabilidad.

No una tabla de casos. Una **sala de operaciones**.

### C. Tuki

- Orbe/presencia persistente.
- Se abre encima de cualquier pantalla.
- Conversación y memoria personal.
- Nunca comparte espacio con Mut.

## 8. Creación de agentes

- **Crear Mut**: se elige departamento, sistemas, normativa y aprobador.
- **Crear Tuki**: se crea para un usuario, con sus canales y permisos.
- No hay agentes de fábrica.
- Un Mut puede tener varios procesos; no un agente por proceso.

## 9. Decisiones pendientes

1. ¿**Dots** es la app de asistente personal (Dot), o te refieres a otra cosa?
2. ¿Un Mut por **departamento** o varios Muts por departamento?
3. ¿El Mut puede actuar solo en acciones de bajo riesgo, o siempre propone?
4. ¿La primera pantalla debe ser el **mapa de agentes** o la **consola del Mut** del usuario?
