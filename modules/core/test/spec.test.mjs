// node --test modules/core/test/*.test.mjs (after npm run build) — the language specification and the guide.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { test } from "node:test";
import { parsePlan } from "@plandl/core/internal";
import {
  CORE_EXAMPLE, FURNITURE_TYPES, PLANDL_CORE, PLANDL_GUIDE, PLANDL_GUIDE_INDEX, PLANDL_SPEC, ROOM_TYPES, SPEC_SECTIONS, SPEC_VERSION,
  WARNING_CODES, resolvePlan, specSection
} from "@plandl/core/internal";

const cli = new URL("../../cli/dist/cli.js", import.meta.url).pathname;

test("the language specification opens with its version and points to the guide", () => {
  assert.ok(PLANDL_SPEC.startsWith(`PlanDL ${SPEC_VERSION}\n\n`));
  assert.match(PLANDL_SPEC, /plandl guide, or plandl\.org\/guide\.txt/);
  assert.match(PLANDL_GUIDE, /plandl spec, or plandl\.org\/spec\.txt/);
});

test("the language names no warning code: the guide explains them all", () => {
  for (const code of Object.keys(WARNING_CODES)) {
    assert.doesNotMatch(PLANDL_SPEC, new RegExp(`\\b${code}\\b`), `${code} is a warning; the language should not name it`);
    assert.match(PLANDL_GUIDE, new RegExp(`^ {2}${code} `, "m"), `the guide's warning list lacks ${code}`);
  }
});

test("both parts list every room type and furniture type", () => {
  for (const type of ROOM_TYPES) {
    assert.match(PLANDL_SPEC, new RegExp(`\\b${type}\\b`));
    assert.match(PLANDL_GUIDE, new RegExp(`^ {2}${type} `, "m"), `the guide's room-type rules lack ${type}`);
  }
  assert.match(PLANDL_SPEC, new RegExp(`^- Furniture types: ${FURNITURE_TYPES.join(", ")}\\.$`, "m"));
  for (const type of FURNITURE_TYPES) {
    assert.match(PLANDL_GUIDE, new RegExp(`^ {2}${type} +depth `, "m"), `the guide's furniture table lacks ${type}`);
  }
});

const run = (...args) => execFileSync(process.execPath, [cli, ...args], { encoding: "utf8" });

/** Runs the CLI expecting it to fail; returns its exit code and standard error. */
function fail(...args) {
  try {
    execFileSync(process.execPath, [cli, ...args], { encoding: "utf8", stdio: "pipe" });
  } catch (error) {
    return { status: error.status, stderr: String(error.stderr) };
  }
  assert.fail(`plandl ${args.join(" ")} should fail`);
}

test("plandl spec prints the core, guide the guide's index, a section by id, and --all the whole text", () => {
  assert.equal(run("spec"), PLANDL_CORE);
  assert.equal(run("guide"), PLANDL_GUIDE_INDEX);
  assert.equal(run("spec", "--all"), `${PLANDL_SPEC}\n${PLANDL_GUIDE}`);
  assert.equal(run("guide", "--all"), PLANDL_GUIDE);
  assert.equal(run("spec", "furniture"), specSection("furniture").text);
  assert.equal(run("spec", "--section", "storeys-stairs"), specSection("storeys-stairs").text);
  assert.equal(run("guide", "clearances"), specSection("clearances").text);
});

test("plandl spec names the sections when it is given an unknown one", () => {
  for (const args of [["spec", "stairs"], ["guide", "--section", "nope"], ["spec", "--section"]]) {
    const { status, stderr } = fail(...args);
    assert.equal(status, 2);
    assert.match(stderr, /syntax, grid, walls, doors-windows/);
  }
  assert.equal(fail("spec", "grid", "--all").status, 2);
  assert.equal(fail("spec", "--bogus").status, 2);
});

// Agents, the skill and plandl.com's MCP server name these ids: a section may be added, never renamed or removed.
const STABLE_IDS = [
  "syntax", "grid", "walls", "doors-windows", "furniture", "room-types", "defaults", "clearances", "merge", "diagonal-walls",
  "storeys-stairs", "roofs", "carports-garages-saunas-pools", "gardens", "sites", "workflow", "commands", "inference", "checks", "sources"
];

test("section ids are stable, unique and plain", () => {
  const ids = SPEC_SECTIONS.map((entry) => entry.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of STABLE_IDS) assert.ok(ids.includes(id), `section ${id} is gone: ids are stable, so keep it`);
  for (const id of ids) assert.match(id, /^[a-z]+(-[a-z]+)*$/);
});

test("every section is reachable from the core's index and through the API and the CLI", () => {
  for (const entry of SPEC_SECTIONS) {
    assert.equal(specSection(entry.id), entry);
    assert.ok(PLANDL_CORE.includes(`\n- ${entry.id} (${(entry.bytes / 1000).toFixed(1)} KB): ${entry.summary}\n`), `the core's index lacks ${entry.id}`);
    assert.ok(entry.text.startsWith(`PlanDL ${SPEC_VERSION}, section ${entry.id}: ${entry.title} (`));
    assert.equal(entry.bytes, Buffer.byteLength(entry.text));
    assert.equal(run("spec", entry.id), entry.text);
    if (entry.parts.includes("guide")) assert.ok(PLANDL_GUIDE_INDEX.includes(`\n- ${entry.id} (`), `the guide's index lacks ${entry.id}`);
  }
  assert.equal(specSection("nope"), undefined);
});

/** A text's blocks: each heading line with the text under it, up to the next heading. */
const HEADING = /\n\n(?=[A-Z][A-Z ,()&-]+\n)/;
const blocks = (text) => text.replace(/\n$/, "").split(HEADING);

test("the sections divide the language and the guide between them: nothing is lost in the split", () => {
  // The whole texts are a title and an introduction, then their blocks; the sections hold those blocks, each once.
  const language = blocks(PLANDL_SPEC).slice(1);
  const guide = blocks(PLANDL_GUIDE).slice(1);
  assert.equal(language[0].split("\n")[0], "VERSION");
  assert.equal(guide[0].split("\n")[0], "WORKFLOW");
  const inSections = SPEC_SECTIONS.flatMap((entry) => blocks(entry.text).slice(1));
  assert.deepEqual([...inSections].sort(), [...language, ...guide].sort());
  // Every line of both texts, but their titles and introductions, is in some section.
  const sectionLines = new Set(SPEC_SECTIONS.flatMap((entry) => entry.text.split("\n")));
  for (const text of [language, guide].map((parts) => parts.join("\n\n"))) {
    for (const line of text.split("\n")) assert.ok(sectionLines.has(line), `no section holds: ${line}`);
  }
  // A section with both parts gives the language first.
  for (const entry of SPEC_SECTIONS.filter((each) => each.parts.length === 2)) {
    const headings = blocks(entry.text).slice(1).map((block) => block.split("\n")[0]);
    assert.ok(language.some((block) => block.startsWith(`${headings[0]}\n`)), `${entry.id} should open with the language`);
  }
});

test("the core stays small and holds what a simple plan needs", () => {
  const bytes = Buffer.byteLength(PLANDL_CORE);
  assert.ok(bytes <= 15000, `the core is ${bytes} bytes; keep it under 15000 and move detail to a section`);
  assert.ok(bytes >= 6000, `the core is ${bytes} bytes: too little to write a plan from`);
  assert.ok(PLANDL_CORE.startsWith(`PlanDL ${SPEC_VERSION} core\n\n`));
  // Every line a plan can hold, with its parameters, and the workflow, verbatim.
  assert.ok(PLANDL_CORE.includes(blocks(specSection("syntax").text).at(-1)));
  assert.ok(PLANDL_CORE.includes(blocks(specSection("workflow").text).at(-1)));
  for (const type of [...ROOM_TYPES, ...FURNITURE_TYPES]) assert.match(PLANDL_CORE, new RegExp(`\\b${type}\\b`));
  assert.ok(PLANDL_CORE.includes(CORE_EXAMPLE));
});

test("the core's example plan has no errors and no warnings", () => {
  const parsed = parsePlan(CORE_EXAMPLE);
  const resolved = resolvePlan(parsed.document, parsed.diagnostics);
  assert.deepEqual(resolved.diagnostics.map((diagnostic) => `${diagnostic.severity} ${diagnostic.code}: ${diagnostic.message}`), []);
});
