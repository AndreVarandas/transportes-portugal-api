const assert = require("node:assert/strict");
const { createHash, randomBytes } = require("node:crypto");
const test = require("node:test");
const { createApp } = require("../dist/http/app");
const { openDatabase } = require("../dist/storage/sqlite");

test("requires a valid bearer token on both v2 routers", async (t) => {
  const db = openDatabase(":memory:");
  t.after(() => db.close());
  const token = randomBytes(32).toString("base64url");
  const app = createApp(db, createHash("sha256").update(token).digest());

  for (const [path, authenticatedStatus] of [
    ["/api/v2/sources", 200],
    ["/api/v2/feeds/carris-metropolitana/lines/invalid/vehicles", 400],
  ]) {
    const anonymous = await app.request(path);
    assert.equal(anonymous.status, 401);
    assert.match(anonymous.headers.get("WWW-Authenticate"), /^Bearer /);

    const wrongToken = randomBytes(32).toString("base64url");
    assert.equal(
      (
        await app.request(path, {
          headers: { Authorization: `Bearer ${wrongToken}` },
        })
      ).status,
      401,
    );
    assert.equal(
      (
        await app.request(path, {
          headers: { Authorization: `Bearer ${token}` },
        })
      ).status,
      authenticatedStatus,
    );
  }
  assert.equal((await app.request("/health")).status, 200);
  const spec = await (await app.request("/openapi.json")).json();
  assert.deepEqual(spec.security, [{ bearerAuth: [] }]);
});
