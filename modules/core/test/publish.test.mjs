// node --test modules/core/test/*.test.mjs (after npm run build) — plandl publish prints a direct editor link.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:http";
import { test } from "node:test";
import { promisify } from "node:util";
import { planBytesOf, planId } from "@plandl/cli";

const cli = new URL("../../cli/dist/cli.js", import.meta.url).pathname;
const example = new URL("../../../examples/open-plan.plandl.json", import.meta.url).pathname;

test("publish links straight to the editor at plandl.com/edit#<id>, and to the plan text", async () => {
  // A stand-in for plandl.com's save function: it checks the content hash and answers with the plan's id.
  const server = createServer((request, response) => {
    const chunks = [];
    request.on("data", (chunk) => chunks.push(chunk));
    request.on("end", () => {
      const bytes = Buffer.concat(chunks);
      const hashed = createHash("sha256").update(bytes).digest("hex") === request.headers["x-amz-content-sha256"];
      response.writeHead(hashed ? 201 : 404, { "content-type": "application/json" });
      response.end(JSON.stringify(hashed ? { id: planId(bytes), created: true } : { error: "wrong content hash" }));
    });
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  const env = { ...process.env, PLANDL_COM_SAVE_URL: `http://127.0.0.1:${server.address().port}/api/plans` };
  try {
    const id = planId(planBytesOf(readFileSync(example, "utf8")));
    const run = (...args) => promisify(execFile)(process.execPath, [cli, "publish", example, ...args], { encoding: "utf8", env });
    const json = JSON.parse((await run("--json")).stdout);
    assert.equal(json.id, id);
    assert.equal(json.editor, `https://plandl.com/edit#${id}`);
    assert.equal(json.plan, `https://plandl.com/p/${id}`);
    const { stdout } = await run();
    assert.match(stdout, new RegExp(`^Editor: https://plandl\\.com/edit#${id}$`, "m"));
    assert.match(stdout, new RegExp(`^Plan text: https://plandl\\.com/p/${id}$`, "m"));
  } finally {
    server.close();
  }
});

test("publish stores every option, checks them all, and opens its links on the options --option picks", async () => {
  const optioned = new URL("../../../examples/options.plandl.json", import.meta.url).pathname;
  const server = createServer((request, response) => {
    const chunks = [];
    request.on("data", (chunk) => chunks.push(chunk));
    request.on("end", () => {
      response.writeHead(201, { "content-type": "application/json" });
      response.end(JSON.stringify({ id: planId(Buffer.concat(chunks)), created: true }));
    });
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  const env = { ...process.env, PLANDL_COM_SAVE_URL: `http://127.0.0.1:${server.address().port}/api/plans` };
  try {
    const id = planId(planBytesOf(readFileSync(optioned, "utf8")));
    const run = (...args) => promisify(execFile)(process.execPath, [cli, "publish", optioned, ...args], { encoding: "utf8", env });
    const json = JSON.parse((await run("--json", "--option", "Kid", "--option", "Porch")).stdout);
    assert.equal(json.id, id, "the stored text is the whole plan, whatever is picked");
    assert.deepEqual(json.options, ["Kid", "Porch"]);
    assert.equal(json.view, `https://plandl.com/view#${id}?2d&opt=Kid,Porch`);
    assert.equal(json.editor, `https://plandl.com/edit#${id}?2d&opt=Kid,Porch`);
    const { stdout } = await run("--option", "Guest");
    assert.match(stdout, new RegExp(`^View: https://plandl\\.com/view#${id}\\?2d&opt=Guest$`, "m"));
    const defaults = JSON.parse((await run("--json", "--option", "Couple")).stdout);
    assert.equal(defaults.view, `https://plandl.com/view#${id}`, "the defaults need no opt=");
    const plain = JSON.parse((await run("--json")).stdout);
    assert.equal(plain.editor, `https://plandl.com/edit#${id}`);
    assert.equal(plain.options, undefined);
    // An error only one option has keeps the plan from plandl.com, whichever options the links open with.
    const broken = join(mkdtempSync(join(tmpdir(), "plandl-publish-")), "options.plandl.json");
    writeFileSync(broken, readFileSync(optioned, "utf8").replace('"over":"Porch"', '"over":"Stoop"'));
    await assert.rejects(promisify(execFile)(process.execPath, [cli, "publish", broken, "--option", "Kid"], { encoding: "utf8", env }), (error) => {
      assert.equal(error.code, 1);
      assert.match(error.stderr, /With options Porch and Porch_roof picked: "roof:…"[^\n]*"over":"Stoop"/);
      return true;
    });
  } finally {
    server.close();
  }
});
