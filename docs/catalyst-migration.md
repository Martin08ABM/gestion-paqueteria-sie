# Preparación de Catalyst para Gestión de Paquetes

Este documento describe una prueba de concepto pendiente; no habilita servicios ni cambia la autenticación o el análisis actuales.

## Preparación en Development

1. Usar un proyecto Catalyst aislado, previa comprobación de su plan y consumo compartido. El proyecto `siecloud` ya existe; no modificarlo sin confirmar que pertenece a esta aplicación.
2. En CloudScale > Authentication, configurar autenticación alojada y el proveedor social Zoho. Catalyst requiere Public Signup para el proveedor social. No usar datos reales sin proteger el registro y las demás prestaciones del proyecto.
3. Configurar el cliente Zoho y las redirecciones que indique la consola para ese proyecto y entorno. No añadir secretos al repositorio ni compartirlos por chat.
4. Mantener el proyecto en Development; no desplegar ni configurar Production durante la prueba.

Estado observado: `siecloud` tiene autenticación alojada, registro público y el proveedor social Zoho habilitados. El registro público no garantiza que los nuevos usuarios pertenezcan a la empresa; la autorización local sigue siendo necesaria. El proyecto es compartido y ya tiene usuarios.

## Prueba de autenticación

- Confirmar qué mecanismo soportado entrega una identidad validable al servidor Next.js alojado fuera de Catalyst. La documentación de `generateAuthToken` para acceso entre dominios exige que ambos servicios estén alojados en el mismo proyecto Catalyst, por lo que no demuestra por sí sola el flujo externo.
- Catalyst documenta una API `project-user/current` con autenticación OAuth. Falta demostrar que acepte el token obtenido en este flujo, con el entorno, el alcance y las garantías de revocación correctos; no usar la identidad hasta verificarlo.
- Probar login Zoho, vencimiento, renovación y cierre real de la sesión, incluidas cookies y dominios; comprobar desactivación de cuenta y revocación de sesiones existentes.
- Mantener Clerk y la autorización local mientras no se demuestre el flujo completo. No aceptar una identidad comunicada por el navegador sin validación del servidor.
- Usar asociaciones explícitas por proveedor y entorno, conservar la aprobación local y aplicar los mismos permisos de administrador normal a todas las cuentas autorizadas, conforme a la decisión del usuario. Mantener desactivadas las cuentas que ya lo estén. Preservar el historial y no borrar cuentas corporativas.
- Antes de migrar, ensayar fotos, rutas, administración y revocación de consultas de Neon Realtime; preparar copia y reversión.

## Evaluación de Zia

Text Analytics procesa texto y ofrece análisis de sentimiento, entidades y palabras clave. No lee imágenes ni sustituye directamente el modelo de visión actual. La prueba propuesta es OCR para extraer texto, con Text Analytics cuando aporte valor, seguido de una extracción de campos evaluada con etiquetas y albaranes representativos. La forma visible del embalaje requiere otra técnica o revisión manual.

Catalyst documenta una API OCR para imágenes con autorización OAuth; la respuesta contiene texto y confianza. No está confirmado cómo se proporcionará y renovará el acceso de servidor en esta instalación, ni si el texto permite reconstruir de manera fiable los campos de los documentos.

Medir exactitud, idiomas, formatos, privacidad, latencia y coste de OCR y Text Analytics por separado, con datos de prueba autorizados. No activar el cambio de proveedor hasta comprobar equivalencia suficiente, presupuesto y manejo de errores; conservar OpenRouter durante la evaluación.

La evaluación se centrará en los servicios Zia elegidos: OCR, Barcode Scanner y Text Analytics. OCR y Barcode Scanner documentan el alcance `ZohoCatalyst.mlkit.READ`; todavía falta configurar un acceso de servidor apropiado y probar las respuestas reales. El lector devuelve el contenido del código, que no debe asumirse automáticamente como número de seguimiento. La aplicación acepta GIF, pero la documentación de OCR y Barcode Scanner no lo incluye: debe gestionarse antes de activar la integración. Cada llamada puede consumir cuota, por lo que hay que confirmar el coste del plan y medir el consumo de cada servicio.

Neon seguirá almacenando los datos, las fotos y las actualizaciones en tiempo real. La migración 012 se probó en la rama aislada `prueba-zoho-identidad`; no se aplicó a `production`. Los enlaces de identidad deben aprobarse explícitamente y vincular cada cuenta Zoho verificada con su cuenta existente, sin crear enlaces por correo no verificado.

Referencias: [acceso social de Zoho](https://docs.catalyst.zoho.com/en/cloud-scale/help/authentication/social-logins/configuring-social-logins/), [acceso entre dominios](https://docs.catalyst.zoho.com/en/cloud-scale/help/authentication/cross-domain-access/), [Text Analytics](https://docs.catalyst.zoho.com/en/zia-services/help/text-analytics/introduction/), [precios](https://catalyst.zoho.com/pricing.html).
