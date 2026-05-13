# Habilitar eScire PM para usuarios del workspace de ChatGPT de eScire

> Nota: ChatGPT Team ahora se denomina **ChatGPT Business** en la documentación de OpenAI. Para activar esto dentro del workspace real de eScire se necesita una sesión con permisos de owner/admin o permisos para crear y compartir GPTs. Este repositorio deja listo el material que el administrador debe copiar y publicar.

## Qué se puede hacer desde este repo

La app eScire PM es una aplicación web React/Vite. ChatGPT no hospeda directamente esta interfaz como app React dentro del chat; por eso el flujo recomendado es:

1. Publicar la app web (`dist/`) en una URL HTTPS.
2. Crear un GPT interno llamado **eScire PM Assistant** en el workspace ChatGPT Business de eScire.
3. Pegar en ese GPT las instrucciones incluidas en [`gpt-instructions/escire-pm-gpt.md`](./gpt-instructions/escire-pm-gpt.md).
4. Compartir el GPT con todo el workspace o con usuarios/grupos específicos.
5. Poner en las instrucciones del GPT la URL HTTPS final de la app, cuando ya esté publicada.

## Paso 1: validar y construir la app

```bash
npm run test
```

Esto ejecuta TypeScript y genera `dist/` con la versión de producción.

## Paso 2: publicar la app

Publica `dist/` en un hosting HTTPS accesible para eScire. Opciones comunes:

- Azure Static Web Apps.
- SharePoint o hosting web corporativo.
- Netlify/Vercel si la política de eScire lo permite.

Guarda la URL final, por ejemplo:

```text
https://pm.escire.example/eScirePM
```

## Paso 3: crear el GPT interno

En ChatGPT Business:

1. Cambia al workspace de eScire.
2. Abre el creador de GPTs.
3. Crea un GPT llamado **eScire PM Assistant**.
4. Copia el bloque de instrucciones desde [`gpt-instructions/escire-pm-gpt.md`](./gpt-instructions/escire-pm-gpt.md).
5. Reemplaza la frase “enlace oficial configurado para eScire PM” por la URL HTTPS real publicada en el Paso 2.
6. Guarda el GPT.

## Paso 4: compartirlo con eScire

Desde el editor del GPT, usa **Share** y elige una opción permitida por el workspace:

- Compartir con usuarios específicos.
- Compartir con grupos.
- Compartir con todo el workspace.
- Compartir con cualquier persona del workspace que tenga el enlace.

Los administradores del workspace pueden restringir o habilitar estas opciones.

## Paso 5: operación diaria recomendada

1. Los coordinadores usan la app web eScire PM para capturar técnicos, actividades y URLs de ActiveCollab.
2. Al cierre del día, exportan el respaldo JSON desde la app.
3. Suben el JSON al canal de Teams o lo adjuntan al GPT interno.
4. En ChatGPT, piden al **eScire PM Assistant** un resumen de bloqueos, eficiencia y actividades sin trazabilidad.

## Limitación importante

No puedo activar el GPT directamente en la cuenta de eScire desde este entorno porque no tengo acceso autenticado al workspace de ChatGPT Business ni permisos de administrador. Lo que sí queda listo es el paquete operativo para que un admin lo publique y lo comparta en minutos.
