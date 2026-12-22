# Gestión de paquetes SIE

Aplicación interna de recepción. Los paquetes se guardan en Neon PostgreSQL. El acceso con Zoho Accounts se ha probado en local con una rama aislada de Neon. Hay configuración preparada para un entorno HTTPS separado, pero todavía no se ha probado en Slate ni está lista para producción; consulta [la preparación de Slate](docs/despliegue-slate.md).

## Prueba local

1. Instala las dependencias con `pnpm install`.
2. Configura los secretos de Zoho en `.env.local` sin compartirlos. Para esta prueba, el cliente registrado usa `http://localhost:3000/api/auth/zoho/callback`. La clave `ZOHO_TEST_SESSION_SECRET` debe generarse de forma aleatoria y mantenerse privada.
3. La prueba usa `ZOHO_LOGIN_POC=1`, `ZOHO_LINK_TEST_ENABLE=1`, `ZOHO_SESSION_TEST=1` y `ZOHO_USE_TEST_LOGIN=1`. Su conexión está restringida en el código a la rama aislada `prueba-zoho-identidad`; no es una configuración de producción general.
4. Ejecuta `pnpm dev` en el puerto 3000 y abre `/sign-in`. Solo pueden entrar identidades Zoho verificadas y asociadas explícitamente a un usuario activo de la aplicación.
5. En esta prueba se pueden registrar y eliminar lógicamente paquetes sin foto. Las fotos nuevas, el análisis y Realtime están desactivados hasta aislar y verificar sus servicios.

La aplicación comprueba la asociación, la autorización y la sesión en cada petición. El cierre de sesión la revoca en la base de prueba. Desactivar un usuario en Zoho no revoca automáticamente una sesión ya abierta: retira también su acceso local; las sesiones de prueba caducan a los 30 minutos.

### Fotos de etiquetas en Neon Object Storage

`neon.ts` declara `photos` como bucket privado. Verifica primero que la región del proyecto admita Neon Object Storage. En la rama de destino revisa el cambio con `neon config status` y `neon config plan`; cuando quieras aprovisionarlo, ejecuta `neon deploy` (o `neon config apply`). El bucket debe permanecer privado. Neon obtiene las credenciales por rama; usa `neon env pull` para incorporarlas a tu entorno local o configura las cuatro variables `AWS_*` como secretos en el entorno de despliegue. Nunca las publiques en el navegador.

La migración `migrations/004_package_photo_key.sql` añade `packages.photo_key`, que admite `NULL` para registros antiguos y paquetes sin foto. Antes de aplicarla, verifica que `DATABASE_URL` corresponda al proyecto, rama y base deseados. Usa una conexión directa para la migración y ejecuta una sola vez:

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 --single-transaction -f migrations/004_package_photo_key.sql
```

No se ejecuta automáticamente. Una foto se sube solo al confirmar el formulario; si falla la escritura de la fila, el servidor intenta borrar el objeto recién cargado. La eliminación de un paquete es lógica y conserva su foto. Al crear un paquete, la compensación entre PostgreSQL y el almacenamiento es de mejor esfuerzo; cualquier fallo se informa y se registra sin imprimir credenciales.

La ruta de lectura comprueba sesión y rol en el servidor y transmite la imagen con `private, no-store`; el navegador nunca recibe credenciales S3 ni una URL pública. Los paquetes previos a esta migración y los que no tengan foto muestran el historial sin etiqueta.

## Acceso y administración

La autenticación de la prueba usa Zoho Accounts OIDC, no Catalyst Authentication. Los identificadores históricos se conservan mediante `zoho_oidc_identity_links` y los nombres se leen desde `app_user_profiles`. Todos los usuarios autorizados tienen el mismo nivel de acceso. La gestión del equipo activa o desactiva el acceso local sin modificar cuentas corporativas y protege al último usuario activo. No hay todavía un flujo para incorporar nuevas cuentas sin una asociación explícita.

Las migraciones 013 a 016 se aplicaron a la rama de prueba. Antes de cualquier aplicación en otro entorno hay que revisar las migraciones, preparar copia y reversión y obtener autorización expresa. La aplicación no está lista para desplegarse: sus rutas de Zoho y base de datos están restringidas deliberadamente al entorno local de prueba.

### Actualizaciones en tiempo real

Neon Realtime está desactivado durante la prueba de Zoho, porque su configuración anterior apunta a recursos compartidos. Falta configurar y verificar un entorno separado antes de habilitarlo.

### Límites de subida de etiquetas

La ruta de análisis acepta imágenes de hasta 5 MiB. Antes de interpretar el formulario multipart, cuenta los bytes del cuerpo mientras lee el stream y cancela la lectura si supera 5 MiB más 32 KiB de margen para el multipart. `Content-Length` se usa solo para rechazar pronto; la comprobación del stream es la que aplica el límite aunque la cabecera falte o declare un tamaño menor. El formulario informa con HTTP 413 cuando se excede el máximo.

Next.js no impone un límite de tamaño de cuerpo a Route Handlers del App Router. El repositorio no incluye configuración que identifique el proveedor de despliegue, por lo que su límite de entrada no se puede determinar desde el código. Configura el proxy o plataforma para aceptar al menos 5 MiB + 32 KiB y rechazar cuerpos mayores. Ese límite externo puede responder antes de que la ruta devuelva su mensaje.

Si se despliega en Vercel, el límite estándar de Functions es 4,5 MB y puede rechazar una imagen válida de 5 MiB antes de llegar a la aplicación. Vercel ofrece actualmente un límite de 20 MiB en beta pública para Functions Node.js con Fluid Compute y memoria Performance de 4 GB; requiere activar `VERCEL_SUPPORT_LARGE_REQUEST_BODY=1` en los entornos del proyecto y volver a desplegar. Edge Runtime mantiene el límite de 4,5 MB. Consulta los [límites de Vercel Functions](https://vercel.com/docs/functions/limitations) y el [anuncio del límite ampliado](https://vercel.com/changelog/vercel-functions-now-support-request-bodies-up-to-20mib). Next.js con Cache Components usa el runtime Node.js por defecto y no admite exportar `runtime` en la ruta; la activación del límite beta y el tamaño de memoria se configuran fuera del repositorio.

Las pruebas locales de lectura limitada se ejecutan con `pnpm test:upload`. Las altas JSON tienen un límite independiente de 32 KiB, también comprobado durante la lectura.

### Cuota de análisis y protección de origen

Antes de desplegar esta versión, prueba y aplica `migrations/010_analysis_rate_limit.sql` en la base de datos de destino, utilizando una conexión directa y el mismo procedimiento transaccional que para las demás migraciones. Sin esta migración los análisis responden con HTTP 503. La cuota es compartida entre ambos tipos de análisis y todas las instancias: cinco intentos por usuario y minuto. Si la base de datos no está disponible, los análisis se rechazan.

Las operaciones de la API con sesión exigen una cabecera `Origin` igual al origen público de la solicitud. Comprueba en cada entorno que el proxy preserve correctamente ese origen; los clientes no navegador deben enviar la cabecera correspondiente.

### Prueba de análisis con Zia

El análisis con Zia es opcional y no está activado por defecto. Para probarlo en un entorno aislado, configura `ANALYSIS_PROVIDER=zia` y las variables de servidor `ZIA_ACCOUNTS_ORIGIN`, `ZIA_API_ORIGIN`, `ZIA_PROJECT_ID`, `ZIA_ORGANIZATION_ID`, `ZIA_ENVIRONMENT`, `ZIA_CLIENT_ID`, `ZIA_CLIENT_SECRET` y `ZIA_REFRESH_TOKEN`. La autorización OAuth debe disponer del alcance `ZohoCatalyst.mlkit.READ`; no guardes credenciales en el repositorio ni las expongas al navegador. No se han creado estas credenciales ni se ha probado aún la integración con una cuenta real.

Zia OCR intenta completar solo los campos explícitos; el usuario debe revisar y completar el resultado. Los albaranes se aceptan únicamente cuando se identifica un único número de seguimiento y un solo bulto explícito; los demás requieren registro manual. Zia admite JPEG, PNG y WebP en esta integración, no GIF. `ZIA_BARCODE=true` habilita Barcode Scanner y `ZIA_TEXT_ANALYTICS=true` habilita Text Analytics; ambas son llamadas adicionales que consumen cuota. Confirma los límites y costes reales antes de activarlas. Si Zia falla, no se envía la imagen a OpenRouter como alternativa automática.

### Migración y reversión

En la rama de prueba se preservaron los nombres históricos de los usuarios existentes. El script `scripts/migrate-clerk-names-test.mjs` solo apunta a esa rama y existe para repetir la copia controlada de nombres cuando las credenciales antiguas están disponibles; no crea ni modifica cuentas de Clerk. No borres los datos antiguos hasta verificar la migración en el entorno de destino.

Los identificadores concretos de Clerk incluidos en las migraciones históricas 006 y 008 no son credenciales. No modifiques esas migraciones antiguas sin revisar el estado de cada base de datos.

La migración 010 de la cuota de análisis debe verificarse por separado antes de habilitar análisis. No presupongas que está aplicada en otra rama. `pnpm lint`, `pnpm build` y las pruebas no aplican migraciones ni verifican la configuración de los servicios externos.
