# eScire PM · Teams Micromanagement

Interfaz React para coordinar trabajo técnico de eScire desde un espacio compartible en Microsoft Teams.

## Funciones principales

- Selección inicial del coordinador que usará la plataforma.
- Alta de personas técnicas por coordinador con rol, correo, especialidad y capacidad semanal.
- Registro de actividades con proyecto, responsable técnico, esfuerzo, horas previstas, fecha compromiso y notas.
- Campo de URL de ActiveCollab por actividad para trazabilidad operativa.
- Seguimiento de estados, cierre con horas reales y cálculo de eficiencia.
- Vista global para líderes con carga por coordinador, enlaces de ActiveCollab y tabla consolidada.
- Persistencia local mediante `localStorage` para conservar el workspace en el navegador o pestaña de Teams.
- Exportación e importación de respaldos JSON para compartir el avance operativo en el canal de Teams.

## Desarrollo

```bash
npm install
npm run dev
```

## Validación

```bash
npm run test
```

## Compartir en Teams

Consulta [`TEAMS_DEPLOYMENT.md`](./TEAMS_DEPLOYMENT.md) para publicar la carpeta `dist/` como pestaña web en Teams y usar respaldos JSON compartidos por el canal.
## Usar con ChatGPT Business

Para que usuarios del workspace de ChatGPT de eScire la usen junto con un GPT interno, consulta [`CHATGPT_WORKSPACE_SETUP.md`](./CHATGPT_WORKSPACE_SETUP.md). Incluye instrucciones listas para copiar en el GPT Builder y compartir el asistente con el workspace.

