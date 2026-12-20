// node --test scripts/plandl-com.test.mjs — the base58 test vectors plandl.com's ids are defined by, and the plans the
// site uploads. Needs the workspaces built (npm test builds them first).
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { base58, examples, placedPlanPaths, planBytes, planId, sitePlans } from "./plandl-com.mjs";

const cli = "modules/cli/dist/cli.js";

test("base58 matches plandl.com's test vectors", () => {
  assert.equal(base58(Buffer.from("Hello World!", "utf8")), "2NEpo7TZRRrLZSi2U");
  assert.equal(base58(Uint8Array.from([0, 0, 1])), "112");
  assert.equal(base58(new Uint8Array()), "");
});

test("a plan id is base58 of the SHA-256 of its bytes", () => {
  const id = planId(Buffer.from("VERSION 1.0\n", "utf8"));
  assert.match(id, /^[1-9A-HJ-NP-Za-km-z]{43,44}$/);
});

test("the site uploads every plan a site example places, before the plan that places it", () => {
  const plans = sitePlans();
  const order = new Map(plans.map(({ path }, index) => [planId(planBytes(path)), index]));
  let placements = 0;
  for (const example of examples) {
    const path = `examples/${example}.plandl.json`;
    // plandl describe finds the placed plans as plandl check does, independently of sitePlans.
    const described = JSON.parse(execFileSync(process.execPath, [cli, "describe", path, "--offline"], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }));
    // A CARPORT or POOL is built in, with no hash and no file of its own.
    // A building of the plot's own file goes with it, uploaded as part of it.
    for (const placement of (described.plans ?? []).filter(({ hash, source }) => hash && !source?.startsWith("building:"))) {
      placements += 1;
      assert.ok(order.has(placement.hash), `${path} places examples/${placement.source} (${placement.hash}), which the site does not upload to plandl.com`);
      assert.ok(order.get(placement.hash) < order.get(planId(planBytes(path))), `examples/${placement.source} is uploaded after ${path}, which places it`);
    }
  }
  assert.ok(placements > 0, "no site example places a plan; this test checks nothing");
});

test("a placed plan that cannot be found stops the upload list", () => {
  const folder = mkdtempSync(join(tmpdir(), "plandl-site-"));
  try {
    const site = join(folder, "site.plandl.json");
    writeFileSync(site, JSON.stringify({ version: "1.0", "plot:Lot": { points: [["0m", "0m"], ["30m", "0m"], ["30m", "30m"], ["0m", "30m"]], "spot:House": { size: ["10m", "10m"], at: ["5m", "5m"], hash: "2AhYb6bjWSN5ernsmX7oAu1MxZbiiJBHSumT8v2gE5A6" } } }));
    assert.throws(() => placedPlanPaths(site), /would not be uploaded to plandl\.com/);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});
