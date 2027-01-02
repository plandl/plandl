// node --test modules/core/test/*.test.mjs (after npm run build) — the main specification (the language and the guide), the checks and the add-ons.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import {
  ADVICE, ADDON_DOOR_TYPES, ADDON_FURNITURE, ADDON_ROOM_TYPES, ADDONS, BIDET_TYPES, BUSH_TYPES, COMMANDS, CORE_EXAMPLE, DOOR_TYPES, FENCE_TYPES,
  FURNITURE_TYPES, PLANDL_ADDONS, PLANDL_ADDONS_INDEX, PLANDL_CHECKS, PLANDL_CORE, PLANDL_GUIDE, PLANDL_GUIDE_INDEX, PLANDL_MAIN, PLANDL_SPEC, POTTED_PLANT_TYPES, ROOF_TYPES,
  ROOM_TYPES, SPEC_SECTIONS, SPEC_VERSION, TERRACE_TYPES, TOILET_TYPES, TREE_TYPES, WARNING_CODES, applyPatch, formatPlan, parameterNames, parsePlan,
  resolvePlan, specSection, warningsOf
} from "@plandl/core/internal";
import { ADDON_SNIPPETS, MAIN_SNIPPETS, membersOf, snippetsOf } from "./fixtures-main-snippets.mjs";

const cli = new URL("../../cli/dist/cli.js", import.meta.url).pathname;

test("the language specification opens with its version and points to the guide", () => {
  assert.ok(PLANDL_SPEC.startsWith(`PlanDL ${SPEC_VERSION}\n\n`));
  assert.match(PLANDL_SPEC, /plandl guide, or plandl\.org\/guide\.txt/);
  assert.match(PLANDL_GUIDE, /plandl spec, or plandl\.org\/spec\.txt/);
});

const has = (text, word) => new RegExp(`\\b${word}\\b`).test(text);
const lower = (words) => words.map((word) => word.toLowerCase());
/** A kind as a plan writes it, in a key: "roof:1", "grid". */
const hasKind = (text, kind) => new RegExp(`"${kind.toLowerCase()}[:"]`).test(text);
/** A parameter or a value as a plan writes it, quoted: "pitch", "garage". */
const hasWord = (text, word) => text.includes(`"${word.toLowerCase()}"`);
const except = (all, some) => all.filter((each) => !some.includes(each));
const mainCodes = warningsOf("main").map(([code]) => code);
const MAIN_FURNITURE = except(FURNITURE_TYPES, ADDON_FURNITURE);
const MAIN_ROOM_TYPES = except(ROOM_TYPES, ADDON_ROOM_TYPES);

// What only the add-ons have, as a plan writes it: kinds in keys ("roof:1"), parameters and values quoted. A new kind,
// parameter or type is missing from the main specification until it is written there or added to the add-ons (and,
// for a kind or a parameter, here). A plot's buildings are "building:<name>"; every file has its "plan:<name>".
const ADDON_KINDS = ["ROOF", "PLOT", "FENCE", "GATE", "BUILDING", "CARPORT", "PATH", "CHIMNEY", "VENT", "GROUP", "STEPS", "RAILING", "APARTMENT", ...ADDON_FURNITURE];
const ADDON_PARAMETERS = ["KNEE_WALL", "ANCHOR", "BEYOND", "DECK", "DOWN", "EDGE", "ENTRANCE_OFFSET", "FLOWERS", "GABLES", "HASH", "PLAN", "NORTH", "OVER", "COVERS", "PITCH", "POINTS", "STEPS", "SURROUND", "TREADS", "TO", "PICK", "MIRROR"];
const ADDON_TYPES = ["SPIRAL", ...ADDON_ROOM_TYPES, ...ADDON_DOOR_TYPES, ...TERRACE_TYPES, ...ROOF_TYPES, ...TREE_TYPES, ...BUSH_TYPES, ...POTTED_PLANT_TYPES];
// The compiler's parameters a plan does not write as parameters: a name and its options are in the key, a fence is an
// object of its own, and a basement is a storey with a "level" below 0.
const NOT_PARAMETERS = ["NAME", "OPTION", "GROUP", "FENCE", "BASEMENT"];

test("the main specification is the language and the guide, and stays within its budget", () => {
  assert.equal(PLANDL_MAIN, `${PLANDL_SPEC}\n${PLANDL_GUIDE}`);
  const bytes = Buffer.byteLength(PLANDL_MAIN);
  assert.ok(bytes <= 80000, `the main specification is ${bytes} bytes; keep it under 80000: is the new feature an add-on?`);
});

test("the main specification and the core's text name nothing that only an add-on explains", () => {
  const core = PLANDL_CORE.slice(0, PLANDL_CORE.indexOf("\nSECTIONS\n"));
  const codes = except(Object.keys(WARNING_CODES), mainCodes);
  assert.ok(codes.includes("PLOT_NO_GATE") && codes.includes("CARPORT_TOO_SMALL") && codes.includes("PLAN_WARNINGS"));
  const typed = (text, type) => hasWord(text, type) || hasKind(text, type);
  for (const [words, named] of [[ADDON_KINDS, hasKind], [ADDON_PARAMETERS, hasWord], [ADDON_TYPES, typed], [codes, has]]) {
    for (const word of words) {
      for (const [name, text] of [["main specification", PLANDL_MAIN], ["core", core]]) assert.ok(!named(text, word), `the ${name} names ${word}, an add-on's`);
      assert.ok(named(PLANDL_ADDONS, word), `the add-ons do not explain ${word}`);
    }
  }
  for (const word of ["carports?", "garages?", "cars?", "roofs?", "eaves", "gardens?", "plots?", "fences?", "gates?", "walkways", "trees?", "bush(es)?", "flowers?", "barbecues?", "pools?", "sites?", "potted plants?", "planters?", "vases?"]) {
    assert.doesNotMatch(PLANDL_MAIN, new RegExp(`\\b${word}\\b`, "i"), `the main specification speaks of ${word}`);
  }
});

test("every command, parameter, type and warning of the language is explained in the main specification or an add-on", () => {
  const furniture = lower(except(FURNITURE_TYPES, ADDON_FURNITURE));
  for (const kind of except(COMMANDS, ADDON_KINDS)) assert.ok(hasKind(PLANDL_SPEC, kind) || furniture.includes(kind.toLowerCase()), `the language lacks "${kind.toLowerCase()}"`);
  assert.ok(hasKind(PLANDL_SPEC, "PLAN"));
  for (const name of except(parameterNames(), [...ADDON_PARAMETERS, ...NOT_PARAMETERS])) assert.ok(hasWord(PLANDL_MAIN, name), `the main specification lacks "${name.toLowerCase()}"`);
  for (const type of [...except(DOOR_TYPES, ADDON_DOOR_TYPES), ...TOILET_TYPES, ...BIDET_TYPES]) assert.ok(hasWord(PLANDL_SPEC, type) || PLANDL_SPEC.includes(`|${type.toLowerCase()}`) || PLANDL_SPEC.includes(`${type.toLowerCase()}|`), `the language lacks "${type.toLowerCase()}"`);
  for (const type of FENCE_TYPES) assert.ok(hasWord(PLANDL_ADDONS, type));
  const explained = new Set(["main", ...Object.keys(ADDONS)].flatMap((part) => warningsOf(part).map(([code]) => code)));
  assert.deepEqual(except(Object.keys(WARNING_CODES), [...explained]), []);
});

test("the main specification and the core name no warning or advice code: check's messages say what to change", () => {
  const core = PLANDL_CORE.slice(0, PLANDL_CORE.indexOf("\nSECTIONS\n"));
  for (const code of Object.keys(WARNING_CODES)) {
    for (const [name, text] of [["main specification", PLANDL_MAIN], ["core", core]]) assert.ok(!has(text, code), `the ${name} names ${code}; state the rule, and leave the code to the section checks`);
  }
});

test("every warning code is listed exactly once in the section checks or in each add-on that adds to it", () => {
  const listed = (text, code) => text.split("\n").filter((line) => new RegExp(`^ {2}${code} +`).test(line)).length;
  const chapters = Object.fromEntries(Object.keys(ADDONS).map((id) => {
    const chapter = blocks(PLANDL_ADDONS).find((block) => block.startsWith(`ADD-ON: ${ADDONS[id].heading}\n`));
    assert.ok(chapter, `addons.txt lacks ${id}`);
    return [id, chapter];
  }));
  const checks = specSection("checks").text;
  assert.ok(checks.includes(blocks(PLANDL_CHECKS).at(-1)));
  for (const code of Object.keys(WARNING_CODES)) {
    const main = mainCodes.includes(code) ? 1 : 0;
    assert.equal(listed(PLANDL_CHECKS, code), main, `PLANDL_CHECKS lists ${code} ${listed(PLANDL_CHECKS, code)} times`);
    assert.equal(listed(checks, code), main, `the section checks lists ${code} ${listed(checks, code)} times`);
    let total = main;
    for (const [id, chapter] of Object.entries(chapters)) {
      const own = warningsOf(id).some(([each]) => each === code) ? 1 : 0;
      assert.equal(listed(chapter, code), own, `the add-on ${id} lists ${code} ${listed(chapter, code)} times`);
      total += own;
    }
    assert.ok(total >= 1, `${code} is listed nowhere: add it to WARNINGS with its text`);
  }
  for (const [code, text] of warningsOf("main")) assert.ok(PLANDL_CHECKS.includes(`  ${code.padEnd(23)} ${text}`) || PLANDL_CHECKS.includes(`  ${code.padEnd(23)} (advice) ${text}`), `PLANDL_CHECKS lacks ${code}'s text`);
  for (const id of Object.keys(ADDONS)) {
    for (const [code, text] of warningsOf(id)) assert.ok(chapters[id].includes(`  ${code.padEnd(23)} ${ADVICE.has(code) ? "(advice) " : ""}${text}`), `${id} lacks ${code}`);
  }
  assert.match(PLANDL_GUIDE, /plandl spec checks/);
});

test("both parts list every room type and furniture type but the add-ons', which their chapters list", () => {
  for (const type of lower(MAIN_ROOM_TYPES)) {
    assert.ok(has(PLANDL_SPEC, type));
    assert.match(PLANDL_GUIDE, new RegExp(`^ {2}${type} `, "m"), `the guide's room-type rules lack ${type}`);
  }
  for (const type of lower(ADDON_ROOM_TYPES)) assert.match(PLANDL_ADDONS, new RegExp(`^ {2}${type} `, "m"));
  assert.match(PLANDL_SPEC, new RegExp(`^- Furniture kinds: ${lower(MAIN_FURNITURE).join(", ")}\\.$`, "m"));
  for (const type of lower(FURNITURE_TYPES)) {
    const [name, text] = lower(ADDON_FURNITURE).includes(type) ? ["add-ons", PLANDL_ADDONS] : ["guide", PLANDL_GUIDE];
    assert.match(text, new RegExp(`^ {2}${type} +depth `, "m"), `the ${name}' furniture table lacks ${type}`);
    assert.match(text, new RegExp(`^ {2}${type} +\\d+mm `, "m"), `the ${name}' clearances lack ${type}`);
  }
});

/** A plan's diagnostics, as "severity CODE: message". */
function diagnosticsOf(source) {
  const parsed = parsePlan(source);
  return resolvePlan(parsed.document, parsed.diagnostics).diagnostics.map(({ severity, code, message }) => `${severity} ${code}: ${message}`);
}

/** A form of the notation, such as {"version":"1.0","plot:<name>":{plot},...}, rather than an example. */
const isForm = (snippet) => /<[a-z]+>/.test(snippet);
/** A patch printed from the first column: {"plan:House":{...}}. */
const isPatch = (snippet) => /^\{"plan:/.test(snippet);

test("every example in the main specification checks with no warnings in a plan that has its rooms", () => {
  const snippets = snippetsOf(PLANDL_MAIN).filter((snippet) => !isForm(snippet) && !isPatch(snippet));
  assert.ok(snippets.length >= 20);
  for (const snippet of snippets) {
    const first = snippet.split("\n")[0];
    assert.ok(MAIN_SNIPPETS[first], `write a plan for the example ${first} in fixtures-main-snippets.mjs`);
    for (const plan of [MAIN_SNIPPETS[first](membersOf(snippet))].flat()) assert.deepEqual(diagnosticsOf(formatPlan(plan)), [], first);
  }
});

test("the main specification's patch applies to the core's example and gives a plan with no errors", () => {
  const patches = snippetsOf(PLANDL_MAIN).filter(isPatch);
  assert.equal(patches.length, 1);
  const { source, changes, diagnostics } = applyPatch(CORE_EXAMPLE, patches[0]);
  assert.deepEqual(diagnostics, []);
  assert.deepEqual(changes.map(({ change, pointer, fields }) => `${change} ${pointer}${fields ? ` (${fields.join(", ")})` : ""}`).sort(), [
    "added /plan:House/room:Bath/window",
    "added /plan:House/room:Living/armchair:1",
    "added /plan:House/room:Living/armchair:2",
    "changed /plan:House/door:Hall-Bath (width)",
    "removed /plan:House/room:Living/sofa"
  ]);
  assert.deepEqual(diagnosticsOf(source).filter((line) => line.startsWith("error")), []);
});

test("every example in the add-ons checks with no errors", () => {
  const snippets = snippetsOf(PLANDL_ADDONS).filter((snippet) => !isForm(snippet));
  assert.ok(snippets.length >= 20);
  for (const snippet of snippets) {
    const first = snippet.split("\n")[0];
    assert.ok(ADDON_SNIPPETS[first], `write a plan for the example ${first} in fixtures-main-snippets.mjs`);
    for (const plan of [ADDON_SNIPPETS[first](membersOf(snippet))].flat()) {
      // A building that takes its plan by "hash" is looked up by the CLI, from the plot's folder or plandl.com.
      const errors = diagnosticsOf(formatPlan(plan)).filter((line) => line.startsWith("error") && !line.startsWith("error PLAN_NOT_FOUND"));
      assert.deepEqual(errors, [], first);
    }
  }
});

const BARE_KINDS = new Set(lower(COMMANDS).filter((kind) => !["apartment", "grid", "default", "version"].includes(kind)));
/** The objects written inline in a text, "kind:name":{...} or bare, "bed":{...}, each with its kind. */
function fragmentsOf(text) {
  const fragments = [];
  // "kind:name":{...}, or a bare key, "bed":{...}: a key of a kind, not a parameter that holds an object ("inferred").
  for (const match of text.matchAll(/"([a-z_]+)(:[^"\s]*)?":\{/g)) {
    if (match[2] === undefined && !BARE_KINDS.has(match[1])) continue;
    let depth = 0;
    let quoted = false;
    let end = match.index + match[0].length - 1;
    for (; end < text.length; end++) {
      const char = text[end];
      if (quoted) {
        if (char === "\\") end++;
        else if (char === '"') quoted = false;
      } else if (char === '"') quoted = true;
      else if (char === "{" || char === "[") depth++;
      else if ((char === "}" || char === "]") && --depth === 0) break;
    }
    fragments.push([match[1], text.slice(match.index, end + 1)]);
  }
  return fragments;
}

test("every object the texts write inline is JSON, of a kind the language has", () => {
  const kinds = new Set([...lower(COMMANDS), "plan"]);
  let count = 0;
  for (const text of [PLANDL_MAIN, PLANDL_ADDONS, PLANDL_CORE]) {
    for (const [kind, fragment] of fragmentsOf(text)) {
      assert.ok(kinds.has(kind), `${fragment}: no kind ${kind}`);
      if (/\.\.\.|…|<|\n/.test(fragment)) continue;
      assert.doesNotThrow(() => JSON.parse(`{${fragment}}`), fragment);
      count++;
    }
  }
  assert.ok(count >= 100);
});

test("homes written from the main specification alone check with no warnings", () => {
  const directory = new URL("main-only/", import.meta.url);
  const homes = readdirSync(directory).filter((name) => name.endsWith(".plandl.json"));
  assert.ok(homes.length >= 3);
  for (const name of homes) {
    const source = readFileSync(new URL(name, directory), "utf8");
    for (const kind of ADDON_KINDS) assert.ok(!hasKind(source, kind), `${name} has a "${kind.toLowerCase()}", an add-on's`);
    for (const word of ADDON_PARAMETERS) assert.ok(!source.includes(`"${word.toLowerCase()}":`), `${name} uses "${word.toLowerCase()}", an add-on's`);
    assert.deepEqual(diagnosticsOf(source), [], name);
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
  assert.equal(run("spec", "--main"), PLANDL_MAIN);
  assert.equal(run("spec", "--addons"), PLANDL_ADDONS_INDEX);
  assert.equal(run("spec", "--addons", "--all"), PLANDL_ADDONS);
  assert.equal(run("spec", "--all"), `${PLANDL_MAIN}\n${PLANDL_CHECKS}\n${PLANDL_ADDONS}`);
  assert.equal(run("spec", "checks"), specSection("checks").text);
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
  assert.equal(fail("spec", "--main", "--all").status, 2);
  assert.equal(fail("spec", "--main", "--addons").status, 2);
  assert.equal(fail("spec", "roofs", "--addons").status, 2);
  assert.equal(fail("guide", "--main").status, 2);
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
    const addon = !entry.parts.includes("addon") ? "" : entry.parts.length === 1 ? "add-on, " : "part add-on, ";
    assert.ok(PLANDL_CORE.includes(`\n- ${entry.id} (${addon}${(entry.bytes / 1000).toFixed(1)} KB): ${entry.summary}\n`), `the core's index lacks ${entry.id}`);
    assert.ok(entry.text.startsWith(`PlanDL ${SPEC_VERSION}, section ${entry.id}: ${entry.title} (`));
    assert.equal(entry.bytes, Buffer.byteLength(entry.text));
    assert.equal(run("spec", entry.id), entry.text);
    if (entry.parts.includes("guide")) assert.ok(PLANDL_GUIDE_INDEX.includes(`\n- ${entry.id} (`), `the guide's index lacks ${entry.id}`);
    assert.equal(PLANDL_ADDONS_INDEX.includes(`\n- ${entry.id} (`), entry.parts.includes("addon"));
  }
  assert.equal(specSection("nope"), undefined);
});

/** A text's blocks: each heading line with the text under it, up to the next heading. */
const HEADING = /\n\n(?=[A-Z][A-Z ,()&:-]+\n)/;
const blocks = (text) => text.replace(/\n$/, "").split(HEADING);

test("the sections divide the language, the guide, the checks and the add-ons between them: nothing is lost in the split", () => {
  // The whole texts are a title and an introduction, then their blocks; the sections hold those blocks, each once.
  const language = blocks(PLANDL_SPEC).slice(1);
  const guide = blocks(PLANDL_GUIDE).slice(1);
  const checks = blocks(PLANDL_CHECKS).slice(1);
  const addons = blocks(PLANDL_ADDONS).slice(1);
  assert.equal(addons.length, Object.keys(ADDONS).length);
  assert.equal(language[0].split("\n")[0], "VERSION");
  assert.equal(guide[0].split("\n")[0], "WORKFLOW");
  const inSections = SPEC_SECTIONS.flatMap((entry) => blocks(entry.text).slice(1));
  assert.deepEqual([...inSections].sort(), [...language, ...guide, ...checks, ...addons].sort());
  // Every line of the four texts, but their titles and introductions, is in some section.
  const sectionLines = new Set(SPEC_SECTIONS.flatMap((entry) => entry.text.split("\n")));
  for (const text of [language, guide, checks, addons].map((parts) => parts.join("\n\n"))) {
    for (const line of text.split("\n")) assert.ok(sectionLines.has(line), `no section holds: ${line}`);
  }
  // A section gives the language first, then the guide, the checks, then the add-ons.
  for (const entry of SPEC_SECTIONS) {
    const order = blocks(entry.text).slice(1).map((block) => (language.includes(block) ? "language" : guide.includes(block) ? "guide" : checks.includes(block) ? "checks" : "addon"));
    assert.deepEqual([...new Set(order)], entry.parts);
    assert.deepEqual(order, [...order].sort((a, b) => entry.parts.indexOf(a) - entry.parts.indexOf(b)), `${entry.id} mixes its parts`);
  }
});

test("the core stays small and holds what a simple plan needs", () => {
  const bytes = Buffer.byteLength(PLANDL_CORE);
  assert.ok(bytes <= 15000, `the core is ${bytes} bytes; keep it under 15000 and move detail to a section`);
  assert.ok(bytes >= 6000, `the core is ${bytes} bytes: too little to write a plan from`);
  assert.ok(PLANDL_CORE.startsWith(`PlanDL ${SPEC_VERSION} core\n\n`));
  // Every line of an ordinary home, with its parameters, and the workflow, verbatim.
  assert.ok(PLANDL_CORE.includes(blocks(specSection("syntax").text).at(-1)));
  assert.ok(PLANDL_CORE.includes(blocks(specSection("workflow").text).at(-1)));
  for (const type of lower([...MAIN_ROOM_TYPES, ...MAIN_FURNITURE])) assert.match(PLANDL_CORE, new RegExp(`\\b${type}\\b`));
  assert.ok(PLANDL_CORE.includes(CORE_EXAMPLE));
});

test("the core's example plan has no errors and no warnings, and is written as plandl writes a plan", () => {
  assert.deepEqual(diagnosticsOf(CORE_EXAMPLE), []);
  assert.equal(formatPlan(JSON.parse(CORE_EXAMPLE)).trimEnd(), CORE_EXAMPLE.trimEnd());
});
