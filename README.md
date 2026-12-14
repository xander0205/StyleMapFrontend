# StyleMap Frontend

| Carpeta | Tecnología | Estado |
|---|---|---|
| `web/` | Angular 22.3, Vitest, nginx en Docker | IMPLEMENTADO: navegación por áreas, ingreso/registro con sesión en memoria + cookie HttpOnly, "Mis negocios" (negocio, sedes, servicios, oferta por sede, invitar y asignar profesionales) y agenda de sede (jornadas, disponibilidad, bloqueos, ausencias, cierres); "Profesional" (perfil, especialidades, vínculos, "Mi agenda" consolidada privada con advertencias de cruce y disponibilidad del espacio independiente); Fase 5: "Explorar" (directorio básico de sedes), reservar en una sede (servicios en secuencia, profesional o cualquiera, franjas, Idempotency-Key), "Mis citas" del cliente con cancelación según política y citas del día de la sede (llegó, iniciar, finalizar, no asistió, cancelar con motivo); Fase 6: tomar turno con estado en vivo (posición y rango estimado), "Mis turnos" y lista de espera en "Mis citas", aviso de lista de espera al reservar y "Fila de hoy" de la sede (configuración, llamar siguiente, iniciar, finalizar, retraso, no-show, retirar). Fase 7: "Explorar" como buscador de sedes y profesionales (filtros, orden, ubicación voluntaria, favoritos), ficha pública de sede (/sede/:id), perfil público del profesional (/p/:id, seguir), "Por calificar" y "Mis favoritos" en Mis turnos, calificaciones del profesional con respuesta, "Reseñas de la sede" en el negocio y "Moderación de reseñas" en Plataforma (ADR-0014). Fase 8: campana y página de Notificaciones (bandeja y preferencias), "Plan y facturación" en Negocio (uso, cambio de plan con pasarela simulada, anticipo por sede, pagos y reembolsos), "Anticipos pendientes" y "Mis pagos" en Mis turnos, y Plataforma con pestañas Moderación, Planes y Notificaciones (ADR-0015). Ajuste previo a Fase 9: pago PSE con elección de banco y página de banco simulado, planes por tipo, "Mi plan" y agenda independiente del profesional (servicios, anticipo, pagos), selector "Ver como", "Experiencia laboral" (profesional, negocio y perfil público) y "Destacado" en la búsqueda, profesionales con correo corporativo gestionados por el negocio y página /activar (ADR-0016). Perfil del profesional con "Reservar cita o tomar turno" por agenda (Independiente y cada negocio), modalidad a domicilio / en su lugar por franja, "Dónde atiendo" y "Mi fila de hoy" del independiente, /fila-profesional/:id (ADR-0017). Fase 9: "Servicios y precios" de cada profesional en Equipo (qué servicios realiza y precio/minutos propios en ese negocio), precio y minutos propios por sede en "Oferta por sede", y "Fila de hoy en mis sedes" en Profesional (llamar al siguiente, empezar, no llegó, terminar) (ADR-0018). Fase 10: nginx con CSP estricta (scripts solo propios), Permissions-Policy y COOP (ADR-0019) |
| `mobile/` | Expo SDK 58, React Native 0.88, TypeScript | Fase 9 (ADR-0018). IMPLEMENTADO: ingresar, crear cuenta y cerrar sesión (refresh token en el cuerpo, rotación automática); cliente: Explorar sedes y profesionales, ficha de sede, perfil del profesional con una pestaña por agenda, reservar en sede (servicios, profesional o cualquiera, día, hora) y en la agenda independiente (a domicilio con dirección o en su lugar), tomar turno y turno en vivo, Mis turnos (citas, fila, cancelar) y Avisos; profesional: Mi agenda semanal, citas de hoy de su espacio independiente (llegó, empezar, terminar, no asistió), su fila propia (abrir, pausar, cerrar, llamar) y la fila de sus sedes. Sesión guardada con `expo-secure-store` (se recupera al reabrir la app) y navegación con Expo Router usando las mismas rutas que la web: los avisos abren la fila, la reserva o Mis turnos, y `stylemap://turno/<id>` abre un turno. PENDIENTE: push nativo (sin proveedor), pagos de anticipo desde el teléfono (se hacen en la web), panel de negocio en el teléfono |

## Web
```powershell
cd web
npm ci
npm start            # http://localhost:4200 ; /api se reenvía a http://localhost:8085 (proxy.conf.json)
npx ng test --watch=false
npx ng build
```
En Docker la sirve nginx en http://localhost:4280 (ver `C:\StyleMap\up.ps1`).

## Móvil
```powershell
cd mobile
npm ci
# crea mobile\.env con EXPO_PUBLIC_API_URL=http://<IP de tu PC>:8085 (emulador Android: http://10.0.2.2:8085)
npx expo start              # escanea el QR con Expo Go (SDK 58)
```
Comprobaciones sin teléfono:
```powershell
npm run typecheck
$env:EXPO_PUBLIC_API_URL='http://127.0.0.1:8085'; $env:SMOKE_EMAIL='cliente2@demo.stylemap.local'; $env:SMOKE_PASSWORD='<clave demo local>'
npm run smoke:api           # prueba los contratos que usa la app contra la API local (solo lectura)
npm run doctor              # expo-doctor (requiere red)
```
Para que el teléfono llegue a la API pon `API_BIND=0.0.0.0` en `C:\StyleMap\.env` y ejecuta `.\up.ps1 -NoBuild` (vuelve a `127.0.0.1` al terminar). Paso a paso completo: `docs/guia-de-pruebas-local.md`.


### App Android de pruebas (preproductivo, Fase 11)
- `mobile/eas.json`: perfiles `development`, `preview` (APK de distribución interna apuntando a
  `https://stylemap.inserticsas.com`) y `production`.
- APK: `npm run build:apk` (`eas build --profile preview --platform android`). Actualización sin reinstalar (también
  visible en Expo Go): `npx eas-cli@latest update --channel preview --environment preview --message "..."`.
- Push con `expo-notifications`: se pide permiso al iniciar sesión, el token se registra en el backend y se borra al
  cerrar sesión. En Expo Go (Android) no hay push remoto y la app lo omite en silencio; se prueba con la APK.
- Guía completa (cuentas de Expo y Firebase, servidor, Wompi, Brevo): `StyleMapBackend/docs/despliegue-preproductivo.md`
  (<https://github.com/xander0205/StyleMapBackend/blob/main/docs/despliegue-preproductivo.md>).

## Documentación
`docs/product`, `docs/architecture` (incluye ADR-0009 web/móvil).
