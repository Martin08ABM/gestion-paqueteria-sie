'use strict';

document.getElementById('check').addEventListener('click', async () => {
  const status = document.getElementById('status');
  status.textContent = 'Comprobando la sesión…';
  try {
    await catalyst.auth.isUserAuthenticated();
    const response = await fetch('/server/paquetes_zoho_poc/', { credentials: 'same-origin', cache: 'no-store' });
    status.textContent = response.ok
      ? 'Sesión confirmada por la función local.'
      : `No se pudo confirmar la sesión en la función local (HTTP ${response.status}).`;
  } catch {
    status.textContent = 'No hay una sesión válida o el servicio no está disponible.';
  }
});
