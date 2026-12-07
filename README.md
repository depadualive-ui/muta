# Muta v2

> Reconstrucción desde el modelo validado: **Muta** es el entorno; **Mut** el agente administrativo de empresa; **Tuki** el asistente personal.

![Mapa de agentes](shot-home-v2.png)

## Ejecutar

```bash
pnpm install
pnpm dev        # http://127.0.0.1:4600\npnpm start      # app + Qwen 9B en http://127.0.0.1:4700
pnpm build
pnpm preview
```

## Qué incluye\n\n- **Login** de empleado y sesión local.\n- **Configuración del Despacho**: departamento, puesto, horario y módulos.\n- **Mut.infra con Qwen 9B local**: clasifica la incidencia y la enruta.\n- **Tuki** con horario, modo sueño y briefing.\n- **Desconectar** libera la sesión y conserva el Despacho.

- **Mapa de agentes**: Mut de triaje + Muts de RRHH, IT, ATC y Logística.
- **Consola de Mut**: incidencia enrutada, procedimiento, evidencia, propuesta y aprobación.
- **Nueva incidencia**: entra por el triaje y se clasifica por reglas/procedimiento.
- **Tuki**: capa personal superpuesta; no ve datos de empresa.
- Persistencia local en `muta-v2`.

![Consola de Mut](shot-mut-v2.png)

![Tuki](shot-tuki-v2.png)

## Base

- [Blueprint](docs/BLUEPRINT.md)
- [Fundamentos](docs/FOUNDATIONS.md)

## Límites

- Datos de demo de **Aurora Suministros**.
- Clasificación determinista de demostración; no es el motor final.
- Sin conectores reales todavía.
- Sin Tauri en v2; la v1 tiene el shell de escritorio.
