// Smoke test dokumentasi OpenAPI, Swagger UI, dan kecocokan seluruh rute tanpa database sungguhan.
const assert = require("node:assert/strict");
const test = require("node:test");
const jwt = require("jsonwebtoken");

process.env.NODE_ENV = "development";
process.env.DB_DIALECT = "postgres";
process.env.DB_USER = "postgres";
process.env.DB_DATABASE = "test";
process.env.JWT_SECRET = "test-only-secret";

let databaseCalls = 0;
const dbPath = require.resolve("../config/db");
require.cache[dbPath] = {
  id: dbPath,
  filename: dbPath,
  loaded: true,
  exports: async () => {
    databaseCalls++;
  }
};

const app = require("../index");
const routers = [
  ["/auth", require("../routes/authRoutes")],
  ["/brands", require("../routes/brandRoutes")],
  ["/listings", require("../routes/listingRoutes")],
  ["/offers", require("../routes/offerRoutes")],
  ["/wishlists", require("../routes/wishlistRoutes")],
  ["/chat", require("../routes/chatRoutes")]
];

const PUBLIC_OPS = new Set([
  "get /health",
  "post /auth/register",
  "post /auth/login",
  "post /auth/refresh",
  "post /chat"
]);

test("Swagger UI, OpenAPI 3.0, security, dan kecocokan seluruh rute Express", async () => {
  const server = app.listen(0, "127.0.0.1");
  try {
    await new Promise((resolve, reject) => {
      server.once("listening", resolve);
      server.once("error", reject);
    });
    const base = `http://127.0.0.1:${server.address().port}`;

    // 1. Swagger UI, OpenAPI & halaman chatbot dapat diakses tanpa menyentuh database
    const docs = await fetch(base + "/api-docs");
    assert.equal(docs.status, 200);
    assert.match(await docs.text(), /SwaggerUIBundle/);

    const chatPage = await fetch(base + "/chatbot");
    assert.equal(chatPage.status, 200);
    assert.match(await chatPage.text(), /SoundVault Assistant/);

    const response = await fetch(base + "/openapi.json");
    assert.equal(response.status, 200);
    const spec = await response.json();
    assert.equal(spec.openapi, "3.0.3");
    assert.equal(spec.servers[0].url, "/api");
    assert.equal(databaseCalls, 0);

    // 2. Pastikan seluruh operasi OpenAPI cocok persis dengan router Express
    const actual = ["get /health"];
    for (const [prefix, router] of routers) {
      for (const layer of router.stack) {
        if (!layer.route) continue;
        const routePath = layer.route.path === "/" ? "" : layer.route.path;
        const normalized = `${prefix}${routePath}`.replace(/:(\w+)/g, "{$1}");
        for (const method of Object.keys(layer.route.methods)) {
          actual.push(`${method} ${normalized}`);
        }
      }
    }

    const documented = Object.entries(spec.paths).flatMap(([p, ops]) =>
      Object.keys(ops).map((m) => `${m} ${p}`)
    );
    assert.deepEqual(documented.sort(), actual.sort());
    assert.equal(documented.length, 25);

    // 3. Pastikan skema keamanan Bearer Token sesuai
    for (const [p, ops] of Object.entries(spec.paths)) {
      for (const [m, op] of Object.entries(ops)) {
        const expected = PUBLIC_OPS.has(`${m} ${p}`) ? [] : [{ bearerAuth: [] }];
        assert.deepEqual(op.security, expected, `${m} ${p}`);
      }
    }

    // 4. Pastikan semua $ref mengarah ke schema yang benar-benar ada
    const verifyRefs = (node) => {
      if (!node || typeof node !== "object") return;
      if (node.$ref) {
        const name = node.$ref.split("/").pop();
        assert.ok(spec.components.schemas[name], `Missing schema: ${node.$ref}`);
      }
      for (const child of Object.values(node)) verifyRefs(child);
    };
    verifyRefs(spec);

    // 5. Endpoint terproteksi menolak request tanpa token (401)
    const protectedRes = await fetch(base + "/api/brands");
    assert.equal(protectedRes.status, 401);
    assert.equal(databaseCalls, 1);

    // 6. Endpoint login memvalidasi payload kosong dan payload non-string (400)
    const loginRes = await fetch(base + "/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}"
    });
    assert.equal(loginRes.status, 400);

    const badTypeLogin = await fetch(base + "/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: { $ne: "" }, password: 123 })
    });
    assert.equal(badTypeLogin.status, 400);

    // 7. Header keamanan aktif dan refresh token ditolak pada endpoint Bearer
    assert.equal(docs.headers.get("x-powered-by"), null);
    assert.equal(docs.headers.get("x-content-type-options"), "nosniff");
    assert.equal(docs.headers.get("x-frame-options"), "DENY");

    const refreshToken = jwt.sign(
      { id_user: 1, email: "a@b.c", role: "USER", token_type: "refresh" },
      process.env.JWT_SECRET,
      { algorithm: "HS256", expiresIn: "1h" }
    );
    const wrongTypeRes = await fetch(base + "/api/brands", {
      headers: { Authorization: `Bearer ${refreshToken}` }
    });
    assert.equal(wrongTypeRes.status, 401);

    // 8. Validasi pesan kosong pada endpoint chatbot (400)
    const emptyChat = await fetch(base + "/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: "   " })
    });
    assert.equal(emptyChat.status, 400);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
