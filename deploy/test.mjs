import assert from "node:assert/strict";
const base = "http://127.0.0.1:8000";
const req = (path, method = "GET", admin = false, body) =>
  fetch(base + path, {
    method,
    headers: {
      "Content-Type": "video/mp4",
      ...(admin ? { Authorization: "Bearer test" } : {}),
    },
    body,
  });
assert.equal(
  (await req("/film?mode=public", "POST", false, "fake")).status,
  403,
);
let { id } =
  await (await req("/film?mode=private", "POST", true, new Uint8Array(700000)))
    .json();
assert.ok(id);
assert.equal((await req("/film/" + id)).status, 404);
assert.equal(
  (await (await req("/film/" + id, "GET", true)).arrayBuffer()).byteLength,
  700000,
);
for (const mode of ["link", "public", "private"]) {
  const old = id;
  id =
    (await (await req("/film/" + id + "?mode=" + mode, "PATCH", true)).json())
      .id;
  assert.equal((await req("/film/" + old)).status, 404);
  assert.equal(
    (await req("/film/" + id)).status,
    mode === "private" ? 404 : 200,
  );
  assert.equal(
    (await (await req("/list")).json()).some((f) => f.id === id),
    mode === "public",
  );
}
assert.equal((await req("/film/" + id, "DELETE", true)).status, 200);
console.log("Permisos y revocación correctos");
