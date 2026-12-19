// node --test scripts/cli-features.test.mjs — the CLI on a plan with named grid lines and options, changed by a
// changeset: apply, --changes with --option, orient, infer, compile, and a site that places such a plan.
// Needs the workspaces built (npm test builds them first).
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { applyChanges } from "@plandl/core";
import { PORCH_CHANGES, SPLIT_HOUSE } from "../modules/core/test/fixtures-features.mjs";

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

const house = file("split.plandl", SPLIT_HOUSE);
const porch = file("porch.changes", PORCH_CHANGES);
const described = (...args) => JSON.parse(plandl(["describe", ...args]).stdout);
// Each space's name and area, m² to the cm², in name order.
const areas = (plan) => [...plan.rooms, ...plan.terraces].map((space) => `${space.name} ${(space.area / 1e6).toFixed(2)}`).sort();

test("apply needs a plan and a changeset, each a file or - for the changeset", () => {
  for (const args of [["apply"], ["apply", house], ["apply", "--force", porch], ["apply", house, "--force"]]) {
    const { status, stdout, stderr } = plandl(args);
    assert.equal(status, 2, args.join(" "));
    assert.equal(stdout, "");
    assert.match(stderr, /^Usage: plandl <command>/);
  }
});

test("apply --write changes the plan's file, and -o writes another, leaving the plan as it was", () => {
  const target = file("write/split.plandl", SPLIT_HOUSE);
  const written = plandl(["apply", target, porch, "--write"]);
  assert.equal(written.status, 0, written.stderr);
  assert.equal(written.stdout, `${target}\n`);
  assert.equal(readFileSync(target, "utf8"), applyChanges(SPLIT_HOUSE, PORCH_CHANGES).source);

  const output = join(folder, "out", "deeper", "porch.plandl");
  const copied = plandl(["apply", house, "-", "-o", output], PORCH_CHANGES);
  assert.equal(copied.status, 0, copied.stderr);
  assert.equal(copied.stdout, `${output}\n`);
  assert.equal(readFileSync(output, "utf8"), applyChanges(SPLIT_HOUSE, PORCH_CHANGES).source);
  assert.equal(readFileSync(house, "utf8"), SPLIT_HOUSE);
});

test("a changeset that cannot be applied, or leaves errors, writes nothing, even with --write", () => {
  const target = file("kept/split.plandl", SPLIT_HOUSE);
  const ambiguous = plandl(["apply", target, "-", "--write"], `${PORCH_CHANGES}DELETE WINDOW OPTION=Study\n`);
  assert.equal(ambiguous.status, 1);
  assert.match(ambiguous.stderr, /^<stdin>: not applied, 1 error; nothing was changed\n<stdin>:6:1: error CHANGE_AMBIGUOUS DELETE WINDOW OPTION=Study picks out 2 lines/);
  // Deleting the named line the study's rooms stand on: the changed plan has errors in the Study selection.
  const broken = plandl(["apply", target, "-", "--write"], "DELETE GRIDLINE NAME=Split\n");
  assert.equal(broken.status, 1);
  assert.match(broken.stderr, new RegExp(`^${target}:30:1: error UNKNOWN_GRID_LINE With option Study picked: Living X start Split names no X grid line`, "m"));
  assert.match(broken.stderr, /the changes were not applied to .*: the changed plan has the errors above/);
  assert.equal(readFileSync(target, "utf8"), SPLIT_HOUSE);
});

test("--changes names a changeset that must be a readable file", () => {
  assert.deepEqual(plandl(["check", house, "--changes", join(folder, "missing.changes")]), { status: 2, stdout: "", stderr: `plandl: ${join(folder, "missing.changes")}: no such file.\n` });
  assert.deepEqual(plandl(["check", house, "--changes", folder]), { status: 2, stdout: "", stderr: `plandl: ${folder} is a directory, not a changeset.\n` });
});

test("--changes and --option on one command: the changeset's GRIDLINE, GROUP and option are there to pick", () => {
  const checked = plandl(["check", house, "--changes", porch, "--option", "Porch", "--option", "Study", "--strict", "--quiet"]);
  assert.deepEqual(checked, { status: 0, stdout: `${house}: valid\n`, stderr: "" });
  const plan = described(house, "--changes", porch, "--option", "Porch", "--option", "Study");
  assert.deepEqual(plan.options.picked, ["Study", "Porch"]);
  assert.deepEqual(plan.options.groups.map(({ name, pick }) => [name, pick]), [["Layout", "ONE"], ["Outside", "ANY"]]);
  assert.deepEqual(plan.terraces.map(({ name, bounds }) => [name, bounds.minY]), [["Porch", -1200]]);
  assert.ok(plan.grid.names.y.includes("Front"));
  // Without the changeset, Porch is no option of the plan; without --option, the defaults have no porch.
  assert.match(plandl(["check", house, "--option", "Porch"]).stderr, /^plandl: --option needs one of the plan's options: Open, Study\.\n$/);
  assert.deepEqual(described(house, "--changes", porch).terraces, []);
  // compile draws the porch only when it is picked.
  const drawn = (...args) => plandl(["compile", house, "--changes", porch, ...args]).stdout;
  assert.ok(drawn("--option", "Porch").includes(">Porch<"));
  assert.ok(!drawn().includes(">Porch<"));
});

test("check --changes --json gives each warning at the plan's line or at the changeset's, with --option or without", () => {
  const changes = file("study.changes", "GRIDLINE NAME=Back Y=-1.2m\nDELETE WINDOW WALL=Study_TOP\nAPPEND IN=Study\nARMCHAIR WALL=Study_LEFT OFFSET=1m WIDTH=800mm OPTION=Study\n");
  const where = (report) => report.diagnostics.map(({ code, file, location }) => `${code}@${file ?? "plan"}:${location.line}`).sort();
  const all = JSON.parse(plandl(["check", house, "--changes", changes, "--json"]).stdout);
  assert.equal(all.valid, true);
  assert.deepEqual(where(all), [`FURNITURE_OVERLAP@${changes}:4`, "NO_WINDOW@plan:31", `UNUSED_GRID_LINE@${changes}:1`]);
  const study = JSON.parse(plandl(["check", house, "--changes", changes, "--option", "Study", "--json"]).stdout);
  assert.deepEqual(where(study), where(all));
  assert.ok(study.diagnostics.every(({ message }) => !message.startsWith("With option")));
  const text = plandl(["check", house, "--changes", changes, "--quiet"]).stdout;
  assert.match(text, new RegExp(`^${changes}:4:1: warning FURNITURE_OVERLAP With option Study picked: The armchair in Study overlaps the desk`, "m"));
  assert.match(text, new RegExp(`^${house}:31:1: warning NO_WINDOW With option Study picked: Study has no window`, "m"));
});

test("orient --changes turns the changed plan, which checks clean with the same rooms and areas in each selection", () => {
  const changed = file("porch.plandl", applyChanges(SPLIT_HOUSE, PORCH_CHANGES).source);
  for (const turn of [["--rotate", "90"], ["--rotate", "270", "--mirror"], ["--mirror"]]) {
    const oriented = plandl(["orient", house, "--changes", porch, ...turn]);
    assert.equal(oriented.status, 0, oriented.stderr);
    assert.match(oriented.stdout, /^GRIDLINE NAME=Split [XY]=.*\nGRIDLINE NAME=Front [XY]=/m);
    const turned = file(`turned-${turn.join("")}.plandl`, oriented.stdout);
    assert.deepEqual(plandl(["check", turned, "--strict", "--quiet"]), { status: 0, stdout: `${turned}: valid\n`, stderr: "" }, turn.join(" "));
    for (const options of [[], ["--option", "Study"], ["--option", "Porch"], ["--option", "Study", "--option", "Porch"]]) {
      assert.deepEqual(areas(described(turned, ...options)), areas(described(changed, ...options)), `${turn.join(" ")} ${options.join(" ")}`);
    }
  }
  const failing = plandl(["orient", house, "--changes", "-", "--rotate", "90"], "DELETE GRIDLINE NAME=Split\n");
  assert.equal(failing.status, 1);
  assert.equal(failing.stdout, "");
});

test("infer --changes writes the changed plan's facts, which check holds the plan to", () => {
  const inferred = plandl(["infer", house, "--changes", porch]);
  assert.equal(inferred.status, 0, inferred.stderr);
  assert.match(inferred.stdout, /^TERRACE NAME=Porch X=\[1,2\] Y=\[Front,0\] OPTION=Porch GROUP=Outside INFER INNER_DIMENSIONS=\[2m,1\.2m\] AREA=2\.4sqm ACCESS=\[Hall\]$/m);
  assert.match(inferred.stdout, /^DOOR WALL=Hall_BOTTOM OFFSET=100mm WIDTH=1m INFER /m);
  const written = file("inferred.plandl", inferred.stdout);
  assert.deepEqual(plandl(["check", written, "--strict", "--quiet"]), { status: 0, stdout: `${written}: valid\n`, stderr: "" });
  const target = file("infer-write/split.plandl", SPLIT_HOUSE);
  assert.equal(plandl(["infer", target, "--changes", porch, "--write"]).stdout, `${target}\n`);
  assert.equal(readFileSync(target, "utf8"), inferred.stdout);
});

test("a plot spec plugs in a house with GRIDLINE lines and options by its hash, and a changeset moves its socket", () => {
  const home = file("site/houses/split.plandl", applyChanges(SPLIT_HOUSE, PORCH_CHANGES).source);
  const hash = plandl(["hash", home]).stdout.trim();
  const site = file("site/site.plandl", [
    "VERSION 1.0",
    "PLOT NAME=Lot POINTS=[(0m,0m),(30m,0m),(30m,22m),(0m,22m)]",
    `BUILDING NAME=Home LABEL="Split house" SIZE=[8m,8m] AT=(2m,3m) HASH=${hash}`,
    `BUILDING NAME=Turned SIZE=[8m,8m] AT=(15m,12m) ROTATE=90 MIRROR=TRUE HASH=${hash}`,
    ""
  ].join("\n"));
  const checked = plandl(["check", site, "--offline"]);
  assert.equal(checked.status, 0, checked.stderr);
  assert.match(checked.stdout, /^Split house \(Home\) +BUILDING +houses\/split\.plandl +\(2m,3m\) +7\.9 x 8\.9 m /m);
  assert.match(checked.stdout, /^Turned +BUILDING +houses\/split\.plandl +\(15m,12m\) +8\.9 x 7\.9 m /m);
  const plan = described(site, "--offline");
  assert.deepEqual(plan.plans.map(({ name, bounds }) => [name, bounds.minX, bounds.minY]), [["Home", 2000, 3000], ["Turned", 15000, 12000]]);
  // A changeset to the plot spec moves a socket; --building plugs the house in by its file with it.
  const changes = file("site/move.changes", "REPLACE BUILDING NAME=Home\n" + `BUILDING NAME=Home LABEL="Split house" SIZE=[8m,8m] AT=(3m,3m) HASH=${hash}\n`);
  const shifted = plandl(["describe", site, "--offline", "--changes", changes, "--building", `Turned=${home}`]);
  assert.equal(shifted.status, 0, shifted.stderr);
  assert.deepEqual(JSON.parse(shifted.stdout).plans.map(({ name, bounds }) => [name, bounds.minX]), [["Home", 3000], ["Turned", 15000]]);
});
