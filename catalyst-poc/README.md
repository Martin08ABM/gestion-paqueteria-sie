# Prueba local de identidad Catalyst

El proyecto CLI de esta carpeta contiene únicamente una función nueva. No se ha desplegado. Su respuesta solo sirve para investigar la identidad del llamante, no concede roles ni sustituye la sesión de la aplicación.

En la prueba local con `catalyst serve` y Node.js 20 se comprobó que las peticiones sin credenciales y con una credencial deliberadamente inválida reciben HTTP 401. Esto no demuestra que el inicio de sesión real, la revocación ni la integración con Next.js funcionen.

La pantalla alojada de inicio de sesión devuelve HTTP 400 para el subdocumento `signin` en el navegador de prueba. Una petición anónima equivalente devolvió `Untrusted Domain`. Aún no se ha verificado la causa exacta ni que la respuesta del navegador sea idéntica. No cambiar dominios autorizados u otra configuración compartida para resolverlo sin respetar las restricciones de `AGENTS.md`.

Antes de cualquier despliegue hay que verificar que el nombre no existe, que las reglas exigen autenticación desde el primer momento, que no se actualiza ningún recurso existente y que el proyecto y el entorno son los correctos. Las pruebas deben confirmar cómo llega la sesión de Catalyst desde el Next.js externo y comprobar expiración y revocación. No usar una llamada de servicio o un token administrativo como prueba de identidad de un usuario final.

Zoho documenta que las reglas se crean automáticamente al desplegar una función y que, por defecto, la autenticación es opcional. No se ha confirmado un mecanismo para crear esta función con autenticación requerida desde el primer instante sin editar reglas compartidas del proyecto. No desplegar la prueba hasta resolverlo y verificar que no modifica ningún recurso existente: [Security Rules](https://docs.catalyst.zoho.com/en/serverless/help/security-rules/key-concepts/).

La documentación de `generateAuthToken` para acceso entre dominios limita el flujo documentado a frontend y backend alojados en el mismo proyecto Catalyst. Sigue sin demostrarse su uso para el Next.js alojado externamente: [acceso entre dominios](https://docs.catalyst.zoho.com/en/cloud-scale/help/authentication/cross-domain-access/).

La CLI genera el enlace local al proyecto con `catalyst init`; no guardar credenciales ni `.catalystrc` en el repositorio. La función no se considera lista para producción.
