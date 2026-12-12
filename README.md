# Habitué · Landing de clientes

Base móvil para el club de cada comercio, accesible desde NFC sin instalación.
Las pantallas y la identidad visual se implementarán a partir de los wireframes.

## Desarrollo

Requisito: Node.js >=22.13.0 y npm. Versión de desarrollo fijada: 22.23.4
en `.nvmrc` y `.node-version` (compatible con nvm/fnm). Activarla antes de instalar.

```sh
npm ci
npm run dev
```

Abrir http://localhost:3001 (el panel puede continuar en 3000).

```sh
npm run check
```

Ejecuta ESLint, generación de tipos, TypeScript y build de producción.
`npm run start` sirve el build en el puerto 3001.

## Tecnologías

Next.js App Router, React, TypeScript estricto y Tailwind CSS, con las mismas
versiones declaradas que el panel al inicializar. Roboto local, Radix Slot,
CVA, clsx y tailwind-merge para mantener sus patrones de componentes.
Sin gráficas, React Query ni servicios externos hasta que sean necesarios.

## Organización

- `src/app`: rutas, layouts, metadata y estados de navegación.
- `src/components/ui`: Button (CTA con variantes y asChild), Input y Checkbox.
- `src/components/shared`: FormField accesible con label, ayuda y errores.
- `src/features`: módulos por dominio, con components, contratos, validación y servicios cuando se implementen.
- `src/hooks`: hooks compartidos cuando exista una necesidad real.
- `src/lib`: utilidades transversales; `cn` combina clases como en el panel.
- `public`: recursos estáticos.
- `docs`: alcance y decisiones pendientes.

Los nombres de archivos usan kebab-case, los componentes PascalCase y las
importaciones el alias `@/`. Mantener las páginas ligeras y la lógica de negocio
en features. Usar Server Components por defecto y Client Components solo para
interacción. No agregar dependencias o capas sin un uso concreto.

## Configuración de la landing

Para habilitar Costra y Fresh Food durante el desarrollo, define
`HABITUE_DEMO_MODE=true` en `.env.local` y abre /costra o /fresh-food.
La entrada / muestra instrucciones para acceder desde NFC.

El despliegue público requiere `HABITUE_API_BASE_URL` y un proxy HTTPS que sirva
la aplicación y HabitueApi desde el mismo origen. Consulta
[configuración y verificación del despliegue](docs/frontend-status.md) para las
rutas /club y /nfc, la cookie de cliente y las pruebas pendientes con la API real.

## Vista previa de bienvenida para el panel

El iframe usa `/preview/welcome`, con el prefijo si está configurado
`NEXT_PUBLIC_HABITUE_BASE_PATH` (por ejemplo, `/club/preview/welcome`).
Define `HABITUE_PANEL_ORIGIN` antes de iniciar el servidor de desarrollo o
generar el build. Usa el origen exacto del panel, con esquema y puerto cuando
corresponda. Se admite HTTPS y, en local, HTTP con `localhost`, `127.0.0.1`
o `[::1]`. Sin una configuración válida, la ruta devuelve 404 y la política
de encuadre bloquea el iframe.

En Habitue-Frontend, registra el listener antes de cargar el iframe. Comprueba
que `event.origin` coincide con el origen de la landing (sin el prefijo de
ruta) y que `event.source === iframe.contentWindow`. La landing envía
`{ type: "habitue:welcome-preview:ready", version: 1 }` al padre una vez
que ya está escuchando. Envía el estado inicial al recibirlo y vuelve a
enviar el estado completo en cada cambio, con el origen de la landing como
segundo argumento de `iframe.contentWindow.postMessage`.

```ts
type WelcomePreviewUpdate = {
  type: "habitue:welcome-preview:update";
  version: 1;
  payload: {
    name: string;
    welcomeTitle: string;
    description: string;
    logo: string | Blob | null;
    heroImage: string | Blob | null;
    primaryColor: string;
    priority: "JOIN_CLUB" | "LEAVE_REVIEW";
    scenario: "STANDARD" | "NFC_REVIEW";
    program?: {
      visitsRequired: number;
      welcomeStamps: number;
      rewardDescription: string;
    } | null;
  };
};
```

- `name`, `welcomeTitle` y `description` admiten texto vacío durante la edición
  y hasta 200, 300 y 3000 caracteres, respectivamente. El color usa el formato `#RRGGBB`.
- Cada imagen admite una URL absoluta HTTPS de hasta 4096 caracteres sin
  credenciales, el `File` original de un selector (o un `Blob`) o `null`
  para quitarla. Los archivos pueden ser PNG, JPEG, WebP, GIF o AVIF de hasta
  10 MiB por imagen y deben tener un MIME correspondiente. Envía el objeto
  directamente por `postMessage`.
- `STANDARD` muestra la bienvenida habitual. `NFC_REVIEW` añade la invitación
  a reseñar con el orden que corresponda a `priority`. Si se incluye `program`,
  también aparece la tarjeta de sellos. El objetivo admite entre 1 y 1000
  visitas enteras, los sellos de bienvenida deben ser enteros entre cero y
  el objetivo menos uno, y la recompensa admite hasta 3000 caracteres.
- La landing acepta mensajes del origen configurado y de su ventana padre.
  Los mensajes inválidos se ignoran y conservan la última vista válida. El
  estado vive en el iframe y los botones están deshabilitados.
