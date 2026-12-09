# Gestión de paquetes SIE

Aplicación interna de recepción. Los registros se guardan en Neon PostgreSQL y las fotos adjuntas en el bucket privado `photos` de Neon Object Storage. Las fotos se envían a OpenRouter para analizarlas y, al confirmar el alta, se guardan junto al paquete. El acceso se controla con Neon Auth y roles persistentes.

## Configuración

1. Instala dependencias con `pnpm install`.
2. En la consola de Neon crea o elige un proyecto, rama y base de datos. Copia su cadena de conexión PostgreSQL con SSL.
3. Copia `.env.example` a `.env.local` y asigna `DATABASE_URL` a esa cadena y `OPENROUTER_API_KEY` a tu clave. Tras aprovisionar Object Storage, añade las variables `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_ENDPOINT_URL_S3` y `AWS_REGION` que genera Neon para la rama. Son variables del servidor; no uses el prefijo `NEXT_PUBLIC_` ni compartas el archivo.
4. Antes de ejecutar la migración, comprueba el proyecto, rama y base de datos a los que apunta la cadena. La migración crea la tabla `packages` y su índice; no la ejecutes sobre una tabla existente sin revisar el esquema.
5. Con `psql` instalado, carga la variable `DATABASE_URL` de forma segura en tu entorno y ejecuta una sola vez:

   ```bash
   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 --single-transaction -f migrations/001_create_packages.sql
   ```

   El comando utiliza la base de datos indicada por `DATABASE_URL` del entorno del shell; `.env.local` no se carga automáticamente en `psql`. Evita pegar la cadena de conexión en comandos o compartirla. Si falla, la transacción revierte los cambios. La migración no está pensada para ejecutarse dos veces.
6. Ejecuta `pnpm dev` y abre la dirección indicada. Registra un paquete con y sin foto, recarga para comprobar que persiste y abre la etiqueta desde la columna Foto. Comprueba la búsqueda y los filtros desde Historial.

### Fotos de etiquetas en Neon Object Storage

`neon.ts` declara `photos` como bucket privado. Verifica primero que la región del proyecto admita Neon Object Storage. En la rama de destino revisa el cambio con `neon config status` y `neon config plan`; cuando quieras aprovisionarlo, ejecuta `neon deploy` (o `neon config apply`). El bucket debe permanecer privado. Neon obtiene las credenciales por rama; usa `neon env pull` para incorporarlas a tu entorno local o configura las cuatro variables `AWS_*` como secretos en el entorno de despliegue. Nunca las publiques en el navegador.

La migración `migrations/004_package_photo_key.sql` añade `packages.photo_key`, que admite `NULL` para registros antiguos y paquetes sin foto. Antes de aplicarla, verifica que `DATABASE_URL` corresponda al proyecto, rama y base deseados. Usa una conexión directa para la migración y ejecuta una sola vez:

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 --single-transaction -f migrations/004_package_photo_key.sql
```

No se ejecuta automáticamente. Una foto se sube solo al confirmar el formulario; si falla la escritura de la fila, el servidor intenta borrar el objeto recién cargado. La eliminación de un paquete descarga temporalmente su foto para poder restaurarla si falla la eliminación en PostgreSQL. Al ser dos servicios sin transacción compartida, la compensación es de mejor esfuerzo; cualquier fallo se informa y se registra sin imprimir credenciales.

La ruta de lectura comprueba sesión y rol en el servidor y transmite la imagen con `private, no-store`; el navegador nunca recibe credenciales S3 ni una URL pública. Los paquetes previos a esta migración y los que no tengan foto muestran el historial sin etiqueta.

Configura Neon Auth y los roles antes de usar la aplicación. `pnpm lint` y `pnpm build` comprueban el proyecto, pero no aplican migraciones ni verifican la conexión con Neon.

## Acceso y administración

Neon Auth verifica la identidad. La tabla `app_users` concede el acceso: `admin` puede gestionar usuarios y eliminar paquetes; `companion` puede consultar y registrar paquetes. Se consulta el estado y rol en el servidor en cada operación. La aplicación no tiene registro público; una cuenta Neon Auth por sí sola no concede acceso. Revisa también el registro público del propio proveedor de Neon Auth.

Configura `NEON_AUTH_BASE_URL` y `NEON_AUTH_COOKIE_SECRET` (aleatorio, al menos 32 caracteres), además de `DATABASE_URL` y `OPENROUTER_API_KEY`. Añade el origen de producción a los dominios permitidos de Neon Auth y configura SMTP para producción. La variable `AUTHORIZED_USER_IDS` ya no se utiliza.

### Límites de subida de etiquetas

La ruta de análisis acepta imágenes de hasta 5 MiB. Antes de interpretar el formulario multipart, cuenta los bytes del cuerpo mientras lee el stream y cancela la lectura si supera 5 MiB más 32 KiB de margen para el multipart. `Content-Length` se usa solo para rechazar pronto; la comprobación del stream es la que aplica el límite aunque la cabecera falte o declare un tamaño menor. El formulario informa con HTTP 413 cuando se excede el máximo.

Next.js no impone un límite de tamaño de cuerpo a Route Handlers del App Router. El repositorio no incluye configuración que identifique el proveedor de despliegue, por lo que su límite de entrada no se puede determinar desde el código. Configura el proxy o plataforma para aceptar al menos 5 MiB + 32 KiB y rechazar cuerpos mayores. Ese límite externo puede responder antes de que la ruta devuelva su mensaje.

Si se despliega en Vercel, el límite estándar de Functions es 4,5 MB y puede rechazar una imagen válida de 5 MiB antes de llegar a la aplicación. Vercel ofrece actualmente un límite de 20 MiB en beta pública para Functions Node.js con Fluid Compute y memoria Performance de 4 GB; requiere activar `VERCEL_SUPPORT_LARGE_REQUEST_BODY=1` en los entornos del proyecto y volver a desplegar. Edge Runtime mantiene el límite de 4,5 MB. Consulta los [límites de Vercel Functions](https://vercel.com/docs/functions/limitations) y el [anuncio del límite ampliado](https://vercel.com/changelog/vercel-functions-now-support-request-bodies-up-to-20mib). Next.js con Cache Components usa el runtime Node.js por defecto y no admite exportar `runtime` en la ruta; la activación del límite beta y el tamaño de memoria se configuran fuera del repositorio.

Las pruebas locales de lectura limitada se ejecutan con `pnpm test:upload`.

### Primera persona administradora

Antes de desplegar esta versión, realiza una copia de seguridad y verifica el proyecto, rama y base de datos. Para la instalación existente son `patient-math-10195002`, `production`, `neondb`. Las migraciones anteriores deben estar aplicadas. Prueba `migrations/003_app_users.sql` en una rama aislada y aplícala a la base elegida en una transacción, por ejemplo con `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 --single-transaction -f migrations/003_app_users.sql`. La URL debe ser directa; `psql` no carga `.env.local` automáticamente.

Crea la cuenta inicial mediante el proceso administrado de Neon Auth y verifica su ID en la consola de Neon por un canal de confianza. Solo una persona con acceso administrativo directo a la base debe abrir una sesión `psql` y ejecutar lo siguiente, introduciendo el ID cuando se solicite; no introduzcas contraseñas ni claves en el comando:

```sql
BEGIN;
SELECT pg_advisory_xact_lock(726534119);
\prompt 'ID de la cuenta Neon Auth administradora: ' admin_id
INSERT INTO app_users (user_id, role, active)
SELECT :'admin_id', 'admin', true
WHERE length(trim(:'admin_id')) BETWEEN 1 AND 200
  AND NOT EXISTS (SELECT 1 FROM app_users);
COMMIT;
```

Comprueba que `INSERT` indique una fila; si indica cero, no se ha creado ninguna autorización. Este arranque solo funciona cuando `app_users` está vacía; no hay una ruta web para convertirse en administrador. Verifica que esa cuenta puede iniciar sesión antes de retirar la versión anterior. Si falla, no borres las tablas ni los paquetes: revisa el ID, la conexión y la configuración de Neon Auth con acceso administrativo a la base.

### Gestión habitual

Un administrador abre **Administración**, introduce el ID verificado de una cuenta ya existente de Neon Auth y selecciona su rol. El panel no crea cuentas en Neon. Puede cambiar roles y activar o desactivar usuarios; la base de datos serializa estas operaciones y rechaza quitar el último administrador activo. Un administrador puede eliminar paquetes tras confirmación. Historial permite buscar y filtrar posibles duplicados por número de seguimiento y registros de más de 90 días; son ayudas para revisión, sin borrado automático.

Los paquetes anteriores se conservan; los creados antes de la asociación de usuarios aparecen sin usuario. `pnpm lint` y `pnpm build` no aplican migraciones ni prueban las credenciales de Neon.
