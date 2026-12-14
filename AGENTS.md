# Instrucciones para agentes — StyleMap Frontend

Lee `docs/README.md`. Fuente canónica: `C:\StyleMap\_context`. Contrato de API: OpenAPI del backend (`/v3/api-docs`).

- `web/`: Angular 22 standalone + signals, rutas lazy por área, `es-CO`, accesibilidad WCAG 2.2 AA, estados loading/empty/error.
- `mobile/`: Expo SDK 58 (ver `mobile/AGENTS.md` de Expo: usar `npx expo install` y la documentación versionada).
- Guards y permisos en UI son solo ayuda de UX; el backend es la autoridad.
- Nunca mostrar disponibilidad falsa ni ETA como hora garantizada.
- Nunca revelar en pantallas de negocio datos de otros contextos (agenda independiente, otros negocios).
- Sin secretos en el código ni en `EXPO_PUBLIC_*` (son públicos en el bundle).
- No hacer `git push`; el responsable hace los commits con su cuenta personal.

Comandos: `C:\StyleMap\test.ps1 -Only web` y `C:\StyleMap\test.ps1 -Only mobile`.
