import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

const bucket = "photos";

function client() {
  const { AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_ENDPOINT_URL_S3, AWS_REGION } = process.env;
  if (!AWS_ACCESS_KEY_ID || !AWS_SECRET_ACCESS_KEY || !AWS_ENDPOINT_URL_S3 || !AWS_REGION) {
    throw new Error("El almacenamiento de fotos no está configurado. Configura las variables AWS_* de Neon.");
  }
  return new S3Client({
    region: AWS_REGION,
    endpoint: AWS_ENDPOINT_URL_S3,
    credentials: { accessKeyId: AWS_ACCESS_KEY_ID, secretAccessKey: AWS_SECRET_ACCESS_KEY },
    forcePathStyle: true,
  });
}

export async function uploadPackagePhoto(key: string, bytes: Uint8Array, contentType: string) {
  await client().send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: bytes, ContentType: contentType, CacheControl: "private, no-store" }));
}

export async function downloadPackagePhoto(key: string) {
  const response = await client().send(new GetObjectCommand({ Bucket: bucket, Key: key }));
  if (!response.Body) throw new Error("No se pudo recuperar la foto.");
  return { bytes: await response.Body.transformToByteArray(), contentType: response.ContentType || "application/octet-stream" };
}

export async function deletePackagePhoto(key: string) {
  await client().send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
}
