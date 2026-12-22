# Preparación de una aplicación Slate separada

Este documento describe la preparación local. Todavía no se ha creado ni desplegado una aplicación Slate, y la configuración sigue restringida a la rama aislada de Neon. No utilizar estos pasos para sustituir un despliegue existente.

## Antes de crear recursos

- Confirmar proyecto y entorno de Catalyst, permisos para añadir una aplicación separada y su efecto sobre los recursos compartidos. Revisar el plan, consumo, cuotas, alertas y posibles cargos de la cuenta del propietario.
- Preparar una rama de Git específica y revisar su contenido. No activar Auto Deploy ni actualizar la rama usada por Vercel como efecto de esta prueba.
- Crear únicamente un cliente OAuth nuevo y separado cuando se conozca la URL HTTPS estable de Slate. No modificar el cliente OAuth existente. Registrar exactamente `https://<origen>/api/auth/zoho/callback`; comprobar la región de la cuenta y soporte de redirección en Zoho.
- El cliente OAuth nuevo puede producir una identidad diferente. La asociación actual incluye el ID del cliente local y no se transfiere automáticamente. Hay que verificar la identidad del titular y crear una asociación explícita en la rama aislada antes de conceder acceso; todavía no hay una herramienta terminada para ese paso. No asociar por correo no verificado.

## Parámetros de la nueva aplicación

Seleccionar la rama aprobada, framework Next.js, Node.js 22, raíz `./` y Auto Deploy desactivado. Comprobar en el proyecto el comando de instalación y que Slate use el lockfile de pnpm. Validar que el runtime de Slate soporte las rutas de servidor, Node y las dependencias de este proyecto.

Configurar únicamente como secretos de servidor, sin incluir valores en Git ni capturas:

| Variable | Uso |
| --- | --- |
| `ZOHO_HOSTED_ENABLE` | `1` habilita expresamente el acceso web aislado. |
| `ZOHO_HOSTED_ORIGIN` | Origen HTTPS estable, sin barra final ni ruta. |
| `ZOHO_CLIENT_ID`, `ZOHO_CLIENT_SECRET` | Credenciales del cliente OAuth nuevo para ese origen. |
| `ZOHO_ISOLATED_DATABASE_URL` | Conexión privada a la rama aislada; el código rechaza otras ramas. |
| `ZOHO_TEST_SESSION_SECRET` | Clave aleatoria independiente de al menos 32 bytes, codificada como base64url. |
| `ZOHO_LINK_TEST_ENABLE`, `ZOHO_SESSION_TEST`, `ZOHO_USE_TEST_LOGIN` | `1` habilita las funciones de sesión y base de la prueba aislada. |

El origen y el callback deben coincidir exactamente con el cliente OAuth. No compartir credenciales por chat. Las migraciones 013–016 ya se aplicaron en `prueba-zoho-identidad`; no deben aplicarse en otras ramas sin autorización.

## Comprobaciones antes de abrir acceso

1. Verificar el despliegue y logs sin imprimir credenciales, que la URL corresponda a la nueva aplicación y que el proxy de Slate entregue y controle de forma fiable `X-Forwarded-Host` y HTTPS.
2. Verificar una asociación de identidad explícita para el cliente nuevo. Probar inicio, sesión, cierre y reutilización del cookie después del cierre; comprobar que cuentas no asociadas y usuarios desactivados sean rechazados.
3. Probar permisos y preservación de nombres e historial en la rama aislada; comprobar creación y eliminación lógica de paquetes. Las fotos nuevas, el análisis y Realtime siguen desactivados mientras falten servicios separados y pruebas reales.
4. Mantener el despliegue de Vercel y los datos de producción sin cambios. Antes de pasar a producción, revisar por separado migraciones, respaldo, revocación, permisos, costes, transición de datos y reversión.

La desactivación de un usuario en Zoho no invalida automáticamente una sesión abierta en la app; hay que retirar también el acceso local. Las sesiones actuales caducan a los 30 minutos.
