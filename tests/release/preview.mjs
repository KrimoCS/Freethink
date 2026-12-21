import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { build, createServer, preview } from "vite";
import { empty } from "../../lib/freethink/model.ts";

test("Profile and study views render untrusted labels as text", async (t) => {
  const vite = await createServer({
    server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  });
  t.after(() => vite.close());
  const { Account } = await vite.ssrLoadModule("/app/account.tsx");
  const { Guide } = await vite.ssrLoadModule("/app/guide.tsx");
  const label = "<mark>Sample</mark>";
  const course = { name: label, color: "#6455d7", materials: [] };
  for (const element of [
    createElement(Account, { current: { label }, plan: empty }),
    createElement(Guide, { course, items: [] }),
  ]) {
    const html = renderToStaticMarkup(element);
    assert.ok(html.includes("&lt;mark&gt;Sample&lt;/mark&gt;"));
    assert.ok(!html.includes(label));
  }
});

test("Production build keeps private configuration out of the browser", async (t) => {
  // The component renderer above starts Vite in development mode.
  process.env.NODE_ENV = "production";
  const canary = crypto.randomUUID();
  process.env.VITE_TEST_API_KEY = canary;
  t.after(() => { delete process.env.VITE_TEST_API_KEY; });
  await build({
    logLevel: "warn",
    plugins: [{
      name: "check-public-environment",
      configResolved(config) {
        assert.equal(config.env.PROD, true);
        assert.ok(!Object.hasOwn(config.env, "VITE_TEST_API_KEY"));
      },
    }],
  });
  for (const entry of await readdir("dist", { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const file = await readFile(join(entry.parentPath, entry.name));
    assert.ok(!file.includes(canary), "Unexpected test key in public files");
  }
  const server = await preview({
    preview: { host: "127.0.0.1", port: 0, open: false },
    logLevel: "warn",
  });
  t.after(() => server.close());
  const root = "http://127.0.0.1:" + server.httpServer.address().port;
  const get = (path) => fetch(root + path, {
    headers: { Accept: "text/html" },
    redirect: "error",
  });
  await t.test("The app loads only on the public routes", async () => {
    for (const path of ["/", "/index.html", "/?view=deadlines"]) {
      const res = await get(path);
      assert.equal(res.status, 200, path);
      assert.match(await res.text(), /<div id="root">/);
    }
    for (const path of ["/admin", "/admin/", "/api/profiles", "/api/workspace"]) {
      const res = await get(path);
      assert.equal(res.status, 404, path);
      assert.ok(!(await res.text()).includes('id="root"'));
    }
  });
  await t.test("The production response and static build restrict scripts and forms", async () => {
    const res = await get("/");
    const policy = res.headers.get("content-security-policy");
    const html = await res.text();
    const meta = html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/);
    assert.ok(meta && meta.index < html.indexOf("<script"));
    assert.equal(policy, meta[1] + "; frame-ancestors 'none'");
    const rules = new Set(policy.split("; "));
    for (const rule of [
      "default-src 'none'", "script-src 'self' 'wasm-unsafe-eval'",
      "worker-src 'self'", "form-action 'none'", "object-src 'none'",
      "base-uri 'none'", "connect-src 'self' blob:",
    ])
      assert.ok(rules.has(rule), rule);
    assert.equal(res.headers.get("x-content-type-options"), "nosniff");
    assert.equal(res.headers.get("referrer-policy"), "no-referrer");
    assert.equal(res.headers.get("x-frame-options"), "DENY");
    const headers = await readFile("dist/_headers", "utf8");
    assert.ok(headers.includes("Content-Security-Policy: " + policy));
  });
});
