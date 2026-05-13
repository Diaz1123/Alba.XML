# Publicar eScire PM en Microsoft Teams

Esta app está lista para compartirse como una pestaña web estática en Teams. No requiere backend para iniciar; el workspace se conserva localmente en el navegador y puede compartirse con el equipo mediante respaldos JSON.

## 1. Generar la versión de producción

```bash
npm run test
```

El comando valida TypeScript y genera la carpeta `dist/` con los archivos estáticos.

## 2. Hospedar `dist/`

Publica la carpeta `dist/` en un hosting HTTPS accesible para eScire, por ejemplo:

- SharePoint static hosting o Azure Static Web Apps.
- Netlify, Vercel o un bucket/CDN interno.
- Cualquier servidor HTTPS corporativo.

Teams requiere que la pestaña apunte a una URL `https://`.

## 3. Agregar a Teams

1. Abre el canal de Teams donde trabajará eScire.
2. Selecciona **+** para agregar una pestaña.
3. Elige **Sitio web**.
4. Usa como nombre `eScire PM`.
5. Pega la URL HTTPS donde publicaste la carpeta `dist/`.
6. Guarda la pestaña.

## 4. Compartir el workspace operativo

- Usa **Exportar** para descargar `escire-pm-workspace-YYYY-MM-DD.json`.
- Sube ese JSON al canal de Teams como respaldo operativo.
- Cualquier integrante puede usar **Importar** para cargar el mismo equipo técnico, actividades y URLs de ActiveCollab.

## 5. Recomendación para uso diario

Al cierre del día o después de cambios importantes, exporta un nuevo respaldo y publícalo en Teams con fecha y responsable. Esto mantiene trazabilidad mientras se decide si se conecta una base de datos compartida en una siguiente iteración.
