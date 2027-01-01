import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { buildApp } from "../src/app.ts";

afterEach(() => {
  delete process.env.COMMIT;
});

test("home says hello", async () => {
  const response = await buildApp().inject("/");
  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.json(), { message: "Hello from EvenOdds" });
});

test("health reports the commit", async () => {
  process.env.COMMIT = "abc123";
  const response = await buildApp().inject("/health");
  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.json(), { status: "ok", commit: "abc123" });
});

test("health works without a commit", async () => {
  const response = await buildApp().inject("/health");
  assert.equal(response.json().commit, "dev");
});
