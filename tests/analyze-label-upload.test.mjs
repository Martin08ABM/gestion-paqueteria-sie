import assert from "node:assert/strict";
import test from "node:test";
import { MAX_IMAGE_BYTES, MAX_JSON_BODY_BYTES, MAX_REQUEST_BODY_BYTES, readBoundedJson, readLabelImage, UploadTooLargeError } from "../app/api/analyze-label/upload.mjs";

test("bounded JSON accepts valid input and rejects oversized streams without trusting Content-Length", async () => {
  const valid = new Request("http://localhost/api/packages", { method: "POST", body: '{"carrier":"Test"}' });
  assert.deepEqual(await readBoundedJson(valid), { carrier: "Test" });
  for (const headers of [{}, { "content-length": "1" }, { "content-length": String(MAX_JSON_BODY_BYTES + 1) }]) {
    const request = new Request("http://localhost/api/packages", {
      method: "POST", headers, body: new Uint8Array(MAX_JSON_BODY_BYTES + 1),
    });
    await assert.rejects(readBoundedJson(request), UploadTooLargeError);
  }
});

function makeFormRequest(file) {
  const form = new FormData();
  form.append("image", file, "label.jpg");
  return new Request("http://localhost/api/analyze-label", { method: "POST", body: form });
}

test("accepts an image at the 5 MiB limit with no Content-Length header", async () => {
  const request = makeFormRequest(new Blob([new Uint8Array(MAX_IMAGE_BYTES)], { type: "image/jpeg" }));
  assert.equal(request.headers.has("content-length"), false);

  const image = await readLabelImage(request);
  assert.equal(image.type, "image/jpeg");
  assert.equal(image.size, MAX_IMAGE_BYTES);
});

test("rejects an image larger than 5 MiB with a clear message", async () => {
  const request = makeFormRequest(new Blob([new Uint8Array(MAX_IMAGE_BYTES + 1)], { type: "image/jpeg" }));

  await assert.rejects(readLabelImage(request), (cause) => {
    assert.ok(cause instanceof UploadTooLargeError);
    assert.match(cause.message, /imagen supera el límite de 5 MB/i);
    return true;
  });
});

test("rejects an oversized streamed body when Content-Length is missing", async () => {
  const body = new ReadableStream({
    start(controller) {
      controller.enqueue(new Uint8Array(MAX_REQUEST_BODY_BYTES + 1));
      controller.close();
    },
  });
  const request = new Request("http://localhost/api/analyze-label", {
    method: "POST",
    headers: { "content-type": "multipart/form-data; boundary=test-boundary" },
    body,
    duplex: "half",
  });
  assert.equal(request.headers.has("content-length"), false);

  await assert.rejects(readLabelImage(request), UploadTooLargeError);
});

test("counts the actual stream even when Content-Length is falsely low", async () => {
  const body = new ReadableStream({
    start(controller) {
      controller.enqueue(new Uint8Array(MAX_REQUEST_BODY_BYTES + 1));
      controller.close();
    },
  });
  const request = new Request("http://localhost/api/analyze-label", {
    method: "POST",
    headers: { "content-type": "multipart/form-data; boundary=test-boundary", "content-length": "1" },
    body,
    duplex: "half",
  });

  await assert.rejects(readLabelImage(request), UploadTooLargeError);
});
