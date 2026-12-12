# Despliegue de la landing pública

## Origen y rutas

- Define `HABITUE_API_BASE_URL` en el servidor Next.js con el origen HTTPS público de HabitueApi, sin `/api`. En Docker Compose este valor se carga desde `LANDING_API_BASE_URL`. En el túnel debe corresponder a `TUNNEL_PUBLIC_ORIGIN`.
- Para publicar bajo /club, compila con `NEXT_PUBLIC_HABITUE_BASE_PATH=/club` y conserva ese prefijo al enviar /club y /club/* a Next.js. Retira en Caddy la redirección fija a /club/costra para servir la portada neutra.
- Envía /api/* a HabitueApi en ese mismo origen HTTPS. Conserva el host público y el esquema HTTPS que recibe la API. Comprueba la cookie de sesión de cada club `__Host-Habitue.Customer.<hash-del-slug>`. La sesión, la tarjeta, el canje, el justificante y el cierre de sesión envían `businessSlug`.
- Usa /club/nfc/{token} como URL pública de NFC si se compila bajo /club. Si existen etiquetas grabadas con /nfc/{token}, enruta también esa URL al handler de NFC, conservando el token. Ajusta `Panel__NfcPublicBaseUrl` en el backend y verifica las etiquetas ya grabadas desde un móvil.
- Para una demostración local define `HABITUE_DEMO_MODE=true` y deja vacío el origen de la API. Las fichas Costra y Fresh Food quedan disponibles por slug. La API tiene prioridad cuando está configurada.

## Flujos de interfaz

| Ruta de la landing | Comportamiento |
| --- | --- |
| / y /{slug} | Entrada neutra, identidad del comercio, programa de 1 a 1000 visitas y prioridad de reseñas si el NFC es elegible |
| /nfc/{token} | Valida el NFC, conserva el local y la interacción con caducidad en la pestaña y abre el club |
| /{slug}/registro | Alta por móvil internacional, versiones de consentimiento e interacción NFC cuando está vigente |
| /{slug}/acceso y /{slug}/tarjeta | Consulta la sesión del club, muestra el progreso y las recompensas y permite cerrar la sesión |
| /{slug}/canje/{id} | Consulta el justificante y muestra el código durante el plazo devuelto por la API |

Todos los POST del navegador, incluidos NFC y reseñas, consultan /api/customer/csrf y envían `X-CSRF-Token`. Ante `403 CSRF_INVALID` se obtiene otro token y se repite el POST una vez con el mismo cuerpo y la misma clave. Los intentos de alta y canje se guardan en el almacenamiento de la pestaña antes del envío para poder comprobarlos tras recargar. Se retiran cuando el resultado es definitivo. El alta abre la tarjeta tras recibir `201 VIEW_MEMBERSHIP`. Las reseñas se ofrecen cuando la interacción indica elegibilidad y abren la URL de Google suministrada por HabitueApi.

## Pendientes para publicar

- Comprobar con `empresa-pruebas` la carga de branding, enlaces legales y estados de comercio inexistente, retirado o API no disponible. En el backend, aplicar `database/004_customer_experience.sql` si sigue pendiente y `database/005_customer_landing_contract.sql`. Ejecutar `database/demo_empresa_pruebas_landing_nfc.sql` con la variable de psql `nfc_token` y ejecutar `docker compose run --rm api --backfill-panel-ids` para generar los identificadores públicos.
- Probar en ese entorno el alta y la cookie, contacto duplicado, cambios de consentimiento y recarga de tarjeta. Abrir dos clubes en el mismo navegador y verificar que cerrar sesión en uno deja al otro activo. Probar con NFC físico los sellos, la caducidad, las reseñas del local y el canje con reintento y recarga del justificante.
- Habilitar la recuperación cuando el backend envíe y verifique códigos. Habilitar Wallet cuando HabitueApi emita pases reales de Apple y Google.

Comprobaciones locales con `npm run check`. Ejecuta también el build con el mismo `NEXT_PUBLIC_HABITUE_BASE_PATH` que se utilizará al desplegar.
