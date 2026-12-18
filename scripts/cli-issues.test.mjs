// node --test scripts/cli-issues.test.mjs — `compile --issues` and `png --issues`, and the places in `check --json`.
// Needs the workspaces built (npm test builds them first).
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { PLACED, UNPLACED } from "../modules/core/test/fixtures-issues.mjs";

const folder = mkdtempSync(join(tmpdir(), "plandl-issues-"));
after(() => rmSync(folder, { recursive: true, force: true }));

function file(name, source) {
  const path = join(folder, name);
  writeFileSync(path, source);
  return path;
}

function plandl(...args) {
  const { status, stdout, stderr } = spawnSync(process.execPath, ["modules/cli/dist/cli.js", ...args], { encoding: "utf8" });
  return { status, stdout, stderr, lines: stderr.trim().split("\n") };
}

test("check --json gives each warning's place", () => {
  const { status, stdout } = plandl("check", file("doors.plandl", PLACED.DOOR_SWINGS_COLLIDE), "--json");
  assert.equal(status, 0);
  const { diagnostics } = JSON.parse(stdout);
  assert.ok(diagnostics.find(({ code }) => code === "DOOR_SWINGS_COLLIDE").place.areas[0].length > 2);
});

test("compile --issues marks the warnings and lists them, numbered, on stderr; stdout is the SVG alone", () => {
  const path = file("overlap.plandl", PLACED.FURNITURE_OVERLAP);
  const checked = plandl("check", path).stdout.split("\n").filter((line) => line.includes(" warning "));
  const { status, stdout, lines } = plandl("compile", path, "--issues");
  assert.equal(status, 0);
  assert.match(stdout, /^<svg[^]*<\/svg>\n$/);
  assert.deepEqual(lines, checked.map((line, index) => `${index + 1}. ${line}`));
  checked.forEach((_, index) => assert.ok(stdout.includes(`class="plandl-issue-badge" data-issue="${index + 1}"`)));
  assert.equal(plandl("compile", path).stdout.includes("plandl-issue"), false);
});

test("a warning without a mark says why, and a plan without warnings says so", () => {
  assert.ok(plandl("compile", file("entrance.plandl", UNPLACED.NO_ENTRANCE), "--issues").lines.some((line) => /NO_ENTRANCE .*\(no mark: it is about no single place\)$/.test(line)));
  const upstairs = plandl("compile", file("storeys.plandl", PLACED.UNSUPPORTED_ROOM), "--issues", "--storey", "Ground1").lines;
  assert.ok(upstairs.some((line) => /UNSUPPORTED_ROOM .*\(no mark here: it is on storey Upper\)$/.test(line)));
  assert.match(plandl("compile", "examples/chat-flat.plandl", "--issues").stderr, /no warnings to mark/);
});

test("turned, the warnings are still those of the plan as written", () => {
  const path = file("turned.plandl", PLACED.DOOR_SWINGS_COLLIDE);
  const [plain, turned] = [plandl("compile", path, "--issues"), plandl("compile", path, "--issues", "--rotate", "90", "--mirror")];
  assert.deepEqual(turned.lines, plain.lines);
  assert.notEqual(turned.stdout, plain.stdout);
});

test("png --issues writes a picture that differs from the plain one", () => {
  const path = file("picture.plandl", PLACED.NO_WINDOW);
  const pictures = [["--issues"], []].map((options, index) => {
    const target = join(folder, `${index}.png`);
    assert.equal(plandl("png", path, "--width", "400", "-o", target, ...options).status, 0);
    return readFileSync(target);
  });
  assert.equal(pictures[0].subarray(1, 4).toString(), "PNG");
  assert.equal(pictures[0].equals(pictures[1]), false);
});

test("a site marks the place of a placed plan that has warnings", () => {
  const house = file("house.plandl", PLACED.NO_WINDOW);
  const hash = plandl("hash", house).stdout.match(/[1-9A-HJ-NP-Za-km-z]{43,44}/)[0];
  const site = file("site.plandl", `VERSION 1.0\nGRID LINES_X=[2m,20m] LINES_Y=[3m,20m]\nPLAN NAME=Home HASH=${hash} X=1 Y=1\n`);
  const { diagnostics } = JSON.parse(plandl("check", site, "--json").stdout);
  const place = diagnostics.find(({ code }) => code === "PLAN_WARNINGS").place;
  assert.deepEqual([Math.min(...place.outlines[0].map(({ x }) => x)), Math.min(...place.outlines[0].map(({ y }) => y))], [2000, 3000]);
  const { stdout, stderr } = plandl("compile", site, "--issues");
  assert.match(stderr, /^1\. .*PLAN_WARNINGS/m);
  assert.match(stdout, /data-issue="1" data-code="PLAN_WARNINGS"/);
});

test("check --json numbers the warnings as the drawing does, and groups them into problems", () => {
  const { stdout } = plandl("check", file("numbered.plandl", PLACED.FURNITURE_OVERLAP), "--json");
  const { warnings, problems, diagnostics } = JSON.parse(stdout);
  assert.deepEqual(diagnostics.map(({ number }) => number), diagnostics.map((_, index) => index + 1));
  assert.deepEqual(diagnostics.map(({ location }) => location.line), diagnostics.map(({ location }) => location.line).sort((a, b) => a - b));
  assert.equal(warnings, diagnostics.length);
  assert.equal(problems, new Set(diagnostics.map(({ problem }) => problem)).size);
  assert.equal(diagnostics[0].problem, 1);
});

// A sofa through its wall: an error, but the rest of the plan is drawn.
const invalid = ["VERSION 1.0", "GRID LINES_X=[4m] LINES_Y=[3m]", "ROOM NAME=Living TYPE=LIVING X=[0,1] Y=[0,1]",
  "DOOR BETWEEN=[OUTSIDE,Living] SIDE=BOTTOM WIDTH=900mm", "SOFA WALL=Living_LEFT OFFSET=500mm WIDTH=2m PADDING=3.5m"].join("\n") + "\n";

test("compile --issues draws an invalid plan with its errors marked, and still exits 1; without it, nothing is drawn", () => {
  const path = file("invalid.plandl", invalid);
  const { status, stdout, lines } = plandl("compile", path, "--issues");
  assert.equal(status, 1);
  assert.match(stdout, /^<svg[^]*<\/svg>\n$/);
  assert.match(stdout, /class="plandl-issue-badge" data-issue="1" data-code="FURNITURE_OUTSIDE_ROOM"/);
  assert.match(lines[0], /^1\. .*:5:1: error FURNITURE_OUTSIDE_ROOM /);
  const plain = plandl("compile", path);
  assert.equal(plain.status, 1);
  assert.equal(plain.stdout, "");
  const { diagnostics } = JSON.parse(plandl("check", path, "--json").stdout);
  assert.deepEqual(diagnostics.map(({ code, number }) => [code, number]), [["FURNITURE_OUTSIDE_ROOM", 1]]);
});

test("compile -o - writes the SVG to standard output", () => {
  const { status, stdout } = plandl("compile", file("dash.plandl", PLACED.FURNITURE_OVERLAP), "-o", "-");
  assert.equal(status, 0);
  assert.match(stdout, /^<svg/);
});
