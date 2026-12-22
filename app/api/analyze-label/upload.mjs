export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_MULTIPART_OVERHEAD_BYTES = 32 * 1024;
export const MAX_REQUEST_BODY_BYTES = MAX_IMAGE_BYTES + MAX_MULTIPART_OVERHEAD_BYTES;
const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

const requestTooLargeMessage = "La solicitud supera el tamaño máximo permitido. Selecciona una imagen de hasta 5 MB.";

export class UploadTooLargeError extends Error {
  constructor(message = requestTooLargeMessage) {
    super(message);
    this.name = "UploadTooLargeError";
  }
}

async function cancelBody(body) {
  try {
    await body?.cancel();
  } catch {
    // El cliente puede haber cerrado ya la conexión.
  }
}

export const MAX_JSON_BODY_BYTES = 32 * 1024;

/** @param {Request} request */
export async function readBoundedJson(request) {
  const contentLength = request.headers.get("content-length");
  if (/^\d+$/.test(contentLength ?? "") && BigInt(contentLength) > BigInt(MAX_JSON_BODY_BYTES)) {
    await cancelBody(request.body);
    throw new UploadTooLargeError("Los datos del paquete superan el tamaño máximo permitido.");
  }
  const reader = request.body?.getReader();
  if (!reader) throw new Error("Los datos del paquete no son válidos.");
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_JSON_BODY_BYTES) {
        try { await reader.cancel(); } catch { /* La conexión puede estar cerrada. */ }
        throw new UploadTooLargeError("Los datos del paquete superan el tamaño máximo permitido.");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return JSON.parse(new TextDecoder().decode(bytes));
}

/** @param {Request} request */
export async function readBoundedMultipartFormData(request) {
  const contentType = request.headers.get("content-type");
  if (!contentType || !/^multipart\/form-data\s*;/i.test(contentType)) {
    await cancelBody(request.body);
    throw new Error("Selecciona una imagen válida.");
  }

  const contentLength = request.headers.get("content-length");
  if (/^\d+$/.test(contentLength ?? "") && BigInt(contentLength) > BigInt(MAX_REQUEST_BODY_BYTES)) {
    await cancelBody(request.body);
    throw new UploadTooLargeError();
  }

  const reader = request.body?.getReader();
  if (!reader) throw new Error("No se ha podido leer la imagen. Selecciona otra foto.");

  /** @type {Uint8Array[]} */
  const chunks = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > MAX_REQUEST_BODY_BYTES) {
        try {
          await reader.cancel();
        } catch {
          // El stream puede haberse cerrado al cancelar la subida.
        }
        throw new UploadTooLargeError();
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const body = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }

  let form;
  try {
    const boundedRequest = new Request(request.url, {
      method: "POST",
      headers: { "content-type": contentType },
      body,
    });
    form = await boundedRequest.formData();
  } catch {
    throw new Error("No se ha podido leer la imagen. Selecciona otra foto.");
  }

  return form;
}

/** @param {FormData} form */
export function getOptionalLabelImage(form) {
  const image = form.get("image");
  if (image === null) return null;
  if (!(image instanceof File) || image.size === 0 || !ALLOWED_IMAGE_TYPES.has(image.type)) {
    throw new Error("Selecciona una imagen JPEG, PNG, WebP o GIF válida.");
  }
  if (image.size > MAX_IMAGE_BYTES) {
    throw new UploadTooLargeError("La imagen supera el límite de 5 MB.");
  }
  return image;
}

/** @param {Request} request */
export async function readLabelImage(request) {
  const image = getOptionalLabelImage(await readBoundedMultipartFormData(request));
  if (!image) throw new Error("Selecciona una imagen válida.");
  return image;
}
