// node --test scripts/cli-features.test.mjs — the CLI on a plan with named grid lines and options, changed by a JSON
// Merge Patch: apply, --changes with --option, orient, infer, compile, and a plot that places such a plan by its hash.
// Needs the workspaces built (npm test builds them first).
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { applyPatch, formatPlan } from "@plandl/core";
import { PORCH_PATCH, SPLIT_HOUSE_JSON } from "../modules/core/test/fixtures-features.mjs";

const folder = mkdtempSync(join(tmpdir(), "plandl-features-"));
after(() => rmSync(folder, { recursive: true, force: true }));

function file(name, text) {
  const path = join(folder, name);
  mkdirSync(join(path, ".."), { recursive: true });
  writeFileSync(path, text);
  return path;
}

function plandl(args, input) {
  const { status, stdout, stderr } = spawnSync(process.execPath, ["modules/cli/dist/cli.js", ...args], { encoding: "utf8", input });
  return { status, stdout, stderr };
}

const house = file("split.plandl.json", SPLIT_HOUSE_JSON);
const porch = file("porch.json", PORCH_PATCH);
const withPorch = applyPatch(SPLIT_HOUSE_JSON, PORCH_PATCH).source;
const described = (...args) => JSON.parse(plandl(["describe", ...args]).stdout);
// Each space's name and area, m² to the cm², in name order.
const areas = (plan) => [...plan.rooms, ...plan.terraces].map((space) => `${space.name} ${(space.area / 1e6).toFixed(2)}`).sort();

test("apply needs a plan and a patch, each a file or - for the patch", () => {
  for (const args of [["apply"], ["apply", house], ["apply", "--force", porch], ["apply", house, "--force"]]) {
    const { status, stdout, stderr } = plandl(args);
    assert.equal(status, 2, args.join(" "));
    assert.equal(stdout, "");
    assert.match(stderr, /^Usage: plandl <command>/);
  }
});

test("apply prints the changed plan and, on stderr, what the patch added, changed and removed", () => {
  const applied = plandl(["apply", house, porch]);
  assert.equal(applied.status, 0, applied.stderr);
  assert.equal(applied.stdout, withPorch);
  assert.equal(applied.stderr, [
    "added /building:House/room:Hall/door:1",
    "removed /building:House/door:outside-Hall",
    "added /building:House/gridline:Front",
    "added /building:House/group:Outside",
    "added /building:House/terrace:Porch:Outside:Porch",
    ""
  ].join("\n"));
  // A key the plan has already is changed, not added: its parameters that differ are named.
  const wider = plandl(["apply", house, "-"], '{"building:House":{"door:Hall-Bath":{"width":"900mm"}}}');
  assert.equal(wider.stderr, "changed /building:House/door:Hall-Bath (width)\n");
  assert.equal(plandl(["apply", house, "-"], "{}").stderr, "plandl: the patch changes nothing.\n");
});

test("apply --write changes the plan's file, and -o writes another, leaving the plan as it was", () => {
  const target = file("write/split.plandl.json", SPLIT_HOUSE_JSON);
  const written = plandl(["apply", target, porch, "--write"]);
  assert.equal(written.status, 0, written.stderr);
  assert.equal(written.stdout, `${target}\n`);
  assert.equal(readFileSync(target, "utf8"), withPorch);

  const output = join(folder, "out", "deeper", "porch.plandl.json");
  const copied = plandl(["apply", house, "-", "-o", output], PORCH_PATCH);
  assert.equal(copied.status, 0, copied.stderr);
  assert.equal(copied.stdout, `${output}\n`);
  assert.equal(readFileSync(output, "utf8"), withPorch);
  assert.equal(readFileSync(house, "utf8"), SPLIT_HOUSE_JSON);
});

test("a patch that is not JSON, or leaves errors, writes nothing, even with --write", () => {
  const target = file("kept/split.plandl.json", SPLIT_HOUSE_JSON);
  const broken = plandl(["apply", target, "-", "--write"], '{"building:House":{"gridline:Split":null');
  assert.equal(broken.status, 1);
  assert.equal(broken.stderr, '<stdin>: not applied, 1 error; nothing was changed\n<stdin>:1:41: error JSON_SYNTAX In the patch: Expected , or } after "gridline:Split".\n');
  // Deleting the named line the study's rooms stand on: the changed plan has errors in the Study selection.
  const unnamed = plandl(["apply", target, "-", "--write"], '{"building:House":{"gridline:Split":null}}');
  assert.equal(unnamed.status, 1);
  assert.match(unnamed.stderr, /error UNKNOWN_GRID_LINE at \/building:House\/room:Living:Layout:Study: With option Study picked: /);
  assert.match(unnamed.stderr, /the patch was not applied to .*: the changed plan has the errors above/);
  assert.equal(readFileSync(target, "utf8"), SPLIT_HOUSE_JSON);
});

test("--changes names a patch that must be a readable file", () => {
  assert.deepEqual(plandl(["check", house, "--changes", join(folder, "missing.json")]), { status: 2, stdout: "", stderr: `plandl: ${join(folder, "missing.json")}: no such file.\n` });
  assert.deepEqual(plandl(["check", house, "--changes", folder]), { status: 2, stdout: "", stderr: `plandl: ${folder} is a directory, not a patch.\n` });
});

test("--changes and --option on one command: the patch's grid line, group and option are there to pick", () => {
  const checked = plandl(["check", house, "--changes", porch, "--option", "Porch", "--option", "Study", "--strict", "--quiet"]);
  assert.deepEqual(checked, { status: 0, stdout: `${house}: valid\n`, stderr: "" });
  const plan = described(house, "--changes", porch, "--option", "Porch", "--option", "Study");
  assert.deepEqual(plan.options.picked, ["Study", "Porch"]);
  assert.deepEqual(plan.options.groups.map(({ name, pick }) => [name, pick]), [["Layout", "ONE"], ["Outside", "ANY"]]);
  assert.deepEqual(plan.terraces.map(({ name, bounds }) => [name, bounds.minY]), [["Porch", -1200]]);
  assert.ok(plan.grid.names.y.includes("Front"));
  // Without the patch, Porch is no option of the plan; without --option, the defaults have no porch.
  assert.match(plandl(["check", house, "--option", "Porch"]).stderr, /^plandl: --option needs one of the plan's options: Open, Study\.\n$/);
  assert.deepEqual(described(house, "--changes", porch).terraces, []);
  // compile draws the porch only when it is picked.
  const drawn = (...args) => plandl(["compile", house, "--changes", porch, ...args]).stdout;
  assert.ok(drawn("--option", "Porch").includes(">Porch<"));
  assert.ok(!drawn().includes(">Porch<"));
});

test("check --changes --json gives each warning at the changed plan's object, with --option or without", () => {
  const changes = file("study.json", JSON.stringify({
    "building:House": {
      "gridline:Back": { y: "-1.2m" },
      "room:Study:Layout:Study": { "window:1": null, "armchair:1": { wall: "left", offset: "1m", width: "800mm" } }
    }
  }));
  const where = (report) => report.diagnostics.map(({ code, location }) => `${code}@${location.pointer}`).sort();
  const all = JSON.parse(plandl(["check", house, "--changes", changes, "--json"]).stdout);
  assert.equal(all.valid, true);
  assert.deepEqual(where(all), [
    "FURNITURE_OVERLAP@/building:House/room:Study:Layout:Study/armchair:1",
    "NO_WINDOW@/building:House/room:Study:Layout:Study",
    "UNUSED_GRID_LINE@/building:House/gridline:Back"
  ]);
  const study = JSON.parse(plandl(["check", house, "--changes", changes, "--option", "Study", "--json"]).stdout);
  assert.deepEqual(where(study), where(all));
  assert.ok(study.diagnostics.every(({ message }) => !message.startsWith("With option")));
  const text = plandl(["check", house, "--changes", changes, "--quiet"]).stdout;
  assert.match(text, /^.*split\.plandl\.json:\d+:\d+: warning FURNITURE_OVERLAP at \/building:House\/room:Study:Layout:Study\/armchair:1: With option Study picked: The armchair in Study overlaps the desk/m);
});

test("orient --changes turns the changed plan, which checks clean with the same rooms and areas in each selection", () => {
  const changed = file("porch.plandl.json", withPorch);
  for (const turn of [["--rotate", "90"], ["--rotate", "270", "--mirror"], ["--mirror"]]) {
    const oriented = plandl(["orient", house, "--changes", porch, ...turn]);
    assert.equal(oriented.status, 0, oriented.stderr);
    const json = JSON.parse(oriented.stdout);
    assert.deepEqual(Object.keys(json["building:House"]), Object.keys(JSON.parse(withPorch)["building:House"]), "the keys stay, in their order");
    const turned = file(`turned-${turn.join("")}.plandl.json`, oriented.stdout);
    assert.deepEqual(plandl(["check", turned, "--strict", "--quiet"]), { status: 0, stdout: `${turned}: valid\n`, stderr: "" }, turn.join(" "));
    for (const options of [[], ["--option", "Study"], ["--option", "Porch"], ["--option", "Study", "--option", "Porch"]]) {
      assert.deepEqual(areas(described(turned, ...options)), areas(described(changed, ...options)), `${turn.join(" ")} ${options.join(" ")}`);
    }
  }
  const failing = plandl(["orient", house, "--changes", "-", "--rotate", "90"], '{"building:House":{"gridline:Split":null}}');
  assert.equal(failing.status, 1);
  assert.equal(failing.stdout, "");
});

test("infer --changes writes the changed plan's facts in each object's inferred, which check holds the plan to", () => {
  const inferred = plandl(["infer", house, "--changes", porch]);
  assert.equal(inferred.status, 0, inferred.stderr);
  const json = JSON.parse(inferred.stdout)["building:House"];
  assert.deepEqual(json["terrace:Porch:Outside:Porch"].inferred, { inner_dimensions: ["2m", "1.2m"], area: "2.4sqm", access: ["Hall"] });
  assert.ok(json["room:Hall"]["door:1"].inferred);
  const written = file("inferred.plandl.json", inferred.stdout);
  assert.deepEqual(plandl(["check", written, "--strict", "--quiet"]), { status: 0, stdout: `${written}: valid\n`, stderr: "" });
  const target = file("infer-write/split.plandl.json", SPLIT_HOUSE_JSON);
  assert.equal(plandl(["infer", target, "--changes", porch, "--write"]).stdout, `${target}\n`);
  assert.equal(readFileSync(target, "utf8"), inferred.stdout);
});

test("a plot places a house with grid lines and options by its hash, and a patch moves its spot", () => {
  const home = file("site/houses/split.plandl.json", withPorch);
  const hash = plandl(["hash", home]).stdout.trim();
  const site = file("site/site.plandl.json", formatPlan({
    version: "1.0",
    "plot:Lot": {
      points: [["0m", "0m"], ["30m", "0m"], ["30m", "22m"], ["0m", "22m"]],
      "spot:Home": { label: "Split house", size: ["8m", "8m"], at: ["2m", "3m"], hash },
      "spot:Turned": { size: ["8m", "8m"], at: ["15m", "12m"], rotate: 90, mirror: true, hash }
    }
  }));
  const checked = plandl(["check", site, "--offline"]);
  assert.equal(checked.status, 0, checked.stderr);
  assert.match(checked.stdout, /^Split house \(Home\) +BUILDING +houses\/split\.plandl\.json +\(2m,3m\) +7\.9 x 8\.9 m /m);
  assert.match(checked.stdout, /^Turned +BUILDING +houses\/split\.plandl\.json +\(15m,12m\) +8\.9 x 7\.9 m /m);
  const plan = described(site, "--offline");
  assert.deepEqual(plan.plans.map(({ name, bounds }) => [name, bounds.minX, bounds.minY]), [["Home", 2000, 3000], ["Turned", 15000, 12000]]);
  // A patch to the plot moves a spot; --building puts the house in by its file with it.
  const changes = file("site/move.json", '{"plot:Lot":{"spot:Home":{"at":["3m","3m"]}}}');
  const shifted = plandl(["describe", site, "--offline", "--changes", changes, "--building", `Turned=${home}`]);
  assert.equal(shifted.status, 0, shifted.stderr);
  assert.deepEqual(JSON.parse(shifted.stdout).plans.map(({ name, bounds }) => [name, bounds.minX]), [["Home", 3000], ["Turned", 15000]]);
});
