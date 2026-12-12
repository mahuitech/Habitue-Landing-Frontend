# Propuestas de contrato de la experiencia cliente

Borradores del 18/11/2026 conservados como referencia de los DTO.
Consulta [despliegue y verificación](../frontend-status.md) para conocer el estado
actual de la implementación y lo que falta confirmar con HabitueApi.

- [Convenciones](00-convenciones.md).
- [Landing y NFC](01-landing-nfc.md).
- [Alta y sesión](02-alta-sesion.md).
- [Membresía y recompensas](03-membresia-recompensas.md).
- [Wallet y reseñas](04-wallet-resenas.md).
- [Decisiones abiertas](decisiones-abiertas.md).

## Catálogo propuesto

| Método | URL bajo el origen API | Fase |
| --- | --- | --- |
| GET | `/api/public/businesses/{slug}/landing` | Landing |
| POST | `/api/public/nfc-interactions` | Validar entrada NFC |
| GET | `/api/customer/csrf` | Antes de mutaciones con cookie |
| POST | `/api/public/businesses/{slug}/memberships` | Alta |
| GET | `/api/customer/session?businessSlug={slug}` | Reconocimiento |
| POST | `/api/customer/logout` | Salida |
| POST | `/api/public/access-challenges` | Recuperación posterior |
| POST | `/api/public/access-challenges/{challengeId}/verify` | Recuperación posterior |
| GET | `/api/customer/membership` | Progreso y recompensas |
| POST | `/api/customer/rewards/{rewardId}/redemptions` | Canje; semántica por cerrar |
| GET | `/api/customer/redemptions/{redemptionId}` | Restaurar comprobante |
| POST | `/api/customer/wallet-passes` | Apple / Google Wallet |
| POST | `/api/public/review-outbounds` | Registro de salida a Google |

## Relación con el panel

La landing es una proyección **pública** de negocio, sede, programa y configuración
administrativa, no una exposición directa de sus DTO autenticados. No usa Bearer
ni endpoints administrativos en el navegador del cliente.

- `logoUrl` deriva de `business/settings.logo.url`.
- `heroImageUrl`, título y descripción derivan de `landing/settings`.
- `primaryColor` todavía no aparece en el DTO documentado de configuración del
  panel: acordar su persistencia/edición allí, sin fijarlo solo en esta landing.
- Reglas de progreso y recompensa derivan de `loyalty-program`; un sello de
  bienvenida mostrado en la landing es una oferta, no una visita acreditada.
- Google Reviews depende de la sede resuelta desde el NFC.
- El panel documenta teléfono; el wireframe público ofrece email o móvil. Cerrar
  este cambio de identidad antes de habilitar el alta.
- El canje público y el administrativo deben compartir transición atómica,
  elegibilidad y auditoría. Nunca permitir dos canjes de la misma recompensa.

Ver [decisiones abiertas](decisiones-abiertas.md) antes de implementar módulos.
