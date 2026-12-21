import { test } from "node:test";
import assert from "node:assert/strict";
import { empty } from "../lib/freethink/model.ts";
import { json, owner, storageRequest } from "../server/policy.ts";
import * as client from "../server/storage.ts";

const origin = "https://planner.example";
const user = "session-owner";
const lookup = "a".repeat(64);
const read = { action: "read", lookup };
const remove = { action: "delete", lookup, version: 2, salt: "b".repeat(32) };
const write = {
  ...remove,
  action: "write",
  nonce: "c".repeat(24),
  sealed: "Z".repeat(24),
};
const put = { data: empty, version: 1 };
const erase = { confirm: "erase-my-planners" };

function request(
  method,
  body,
  path = method === "POST" ? "/api/profiles" : "/api/workspace",
) {
  return new Request(origin + path, {
    method,
    headers: { origin, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

async function reject(req, status, method = req.method) {
  const result = await storageRequest(req, method, user);
  assert.ok(result instanceof Response);
  assert.equal(result.status, status);
  assert.equal(result.headers.get("cache-control"), "private, no-store");
}

test("Storage stays disabled without verified host authentication", async () => {
  for (const [method, data] of [
    ["GET"], ["PUT", put], ["DELETE", erase], ["POST", read],
  ]) {
    const req = request(method, data);
    req.headers.set("x-user-id", "client-claim");
    const result = await storageRequest(req, method, await owner());
    assert.equal(result.status, 401);
    assert.equal(req.bodyUsed, false);
  }
});

test("Storage accepts the existing client’s requests using only the host identity", async (t) => {
  const received = [];
  t.mock.method(globalThis, "fetch", async (path, init) => {
    const req = new Request(origin + path, init);
    req.headers.set("sec-fetch-site", "same-origin");
    req.headers.set("x-user-id", "client-claim");
    const result = await storageRequest(req, req.method, user);
    assert.equal(result.user, user);
    received.push([req.method, result.body]);
    return json({ deleted: true, version: 3 });
  });
  await client.getPlanner();
  await client.storePlanner(empty, put.version);
  await client.readProfile(lookup);
  const { nonce, sealed, salt, version } = write;
  await client.writeProfile(lookup, { nonce, sealed, salt, version });
  await client.deleteProfile(lookup, version, salt);
  await client.eraseAll();
  assert.deepEqual(received, [
    ["GET", {}], ["PUT", put], ["POST", read],
    ["POST", write], ["POST", remove], ["DELETE", erase],
  ]);
});

test("Storage rejects URL selectors, unexpected methods, fields and actions", async () => {
  await reject(request("GET", undefined, "/api/workspace?user=other"), 400);
  await reject(request("GET", undefined, "/api/workspace/other"), 400);
  await reject(request("POST", read, "/api/profiles?id=other"), 400);
  await reject(request("DELETE", put), 400, "PUT");
  for (const [method, body] of [
    ["PUT", put], ["DELETE", erase], ["POST", read], ["POST", write], ["POST", remove],
  ]) {
    for (const key of ["user", "role", "admin", "extra"])
      await reject(request(method, { ...body, [key]: "extra" }), 400);
  }
  await reject(request("DELETE", { confirm: "no" }), 400);
  await reject(request("POST", { ...read, action: "signup" }), 400);
  await reject(request("POST", { ...remove, action: "read" }), 400);
  await reject(request("POST", { action: "read" }), 400);
});

test("Storage checks request origin and JSON content type before reading data", async () => {
  for (const [key, value, code] of [
    ["origin", "https://other.example", 403],
    ["origin", null, 403],
    ["sec-fetch-site", "same-site", 403],
    ["sec-fetch-site", "cross-site", 403],
    ["content-type", "text/plain", 415],
    ["content-type", "application/jsonp", 415],
  ]) {
    const req = request("POST", read);
    if (value === null) req.headers.delete(key);
    else req.headers.set(key, value);
    await reject(req, code);
    assert.equal(req.bodyUsed, false);
  }
  const valid = request("PUT", put);
  valid.headers.set("content-type", "application/json; charset=UTF-8");
  assert.deepEqual(await storageRequest(valid, "PUT", user), { user, body: put });
});

test("Storage rejects malformed JSON and limits both declared and streamed sizes", async () => {
  for (const value of [null, [], "hello", undefined])
    await reject(request("PUT", value), 400);
  const invalid = request("PUT", put);
  await reject(new Request(invalid, { body: "{" }), 400);
  const large = request("PUT", put);
  large.headers.set("content-length", "1900000");
  await reject(large, 413);
  assert.equal(large.bodyUsed, false);
  await reject(request("DELETE", { confirm: "é".repeat(520) }), 413);
});
