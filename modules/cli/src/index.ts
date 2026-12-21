import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { DEFAULT_DEFINITIONS, defaultSelection, formatString, optionSetup, pickOption, parseUnits, PLANDL_ADDONS, PLANDL_ADDONS_INDEX, PLANDL_CHECKS, PLANDL_CORE, PLANDL_GUIDE, PLANDL_GUIDE_INDEX, PLANDL_MAIN, resolvePlan, SPEC_LABEL, SPEC_SECTIONS, specSection, summarizePlan } from "@plandl/core/internal";
import type { Diagnostic, PlanDocument, PlanRotation, ResolvedPlan, ResolveOptions, Units } from "@plandl/core/internal";
import { applyPatch, countAdvice, countIssues, coverageOf, coverageReport, diagnosticsByLine, diagnosticsInOrder, formatDiagnostic, inferPlan, issuesOf, numberWarnings, orientDiagnostic, orientPlan, parsePlan, placedErrors, placementOptions, planSchema, roomTable } from "@plandl/core/internal";
import type { PlanChange } from "@plandl/core/internal";
import { parseGridLabels, renderSvg } from "@plandl/svg";
import type { GridLabels } from "@plandl/svg";
import { DEFAULT_PNG_WIDTH, MAX_PNG_WIDTH, renderPng } from "@plandl/svg/png";
import { hashOf, planFinder } from "./library.js";
import { EDITOR_URL, MAX_PLAN_BYTES, PLAN_URL, VIEW_URL, planBytesOf, planId, uploadPlan } from "./plandl-com.js";

export * from "./plandl-com.js";
export { cacheDirectory, hashOf, planFinder } from "./library.js";

const USAGE = `Usage: plandl <command> [arguments]

A plan is JSON, in a .plandl.json file: {"version":"1.0","plan:House":{...}}.

Commands:
  check <file> [--json] [--strict] [--quiet] [--units metric|us] [--offline] [--option name] [--building Name=file]
                              Validate a plan, list warnings, then advice, and print a room table.
                              Each diagnostic gives its line and column and the JSON Pointer of
                              what it is about. --strict fails on warnings (never on advice);
                              --quiet omits the coverage and the room table;
                              --units us gives its sizes in feet and inches and ft².
                              lint is the same command
  infer <file> [--write | -o file]
                              Write what the compiler computes into each object's "inferred"
  apply <file> <patch> [--write | -o file] [--force]
                              Apply a JSON Merge Patch (RFC 7386: the part of the plan that
                              changes, null deletes; - reads it from stdin), print the changed
                              plan, or write it with --write or -o, and list on stderr what it
                              added, changed and removed. A changed plan with errors is not
                              written unless --force
  compile <file> [-o file] [--grid] [--grid-labels dimensions|numbers] [--clearances] [--no-labels]
      [--issues] [--storey name] [--rotate deg] [--mirror] [--units metric|us] [--option name]
                              Render a plan as deterministic SVG, optionally with grid lines
                              and the clear floor furniture, doors and windows need.
                              --issues marks where each of check's warnings is, in red with a
                              number, and each piece of advice in blue, after them, and prints
                              them numbered (on stderr).
                              --grid labels the lines with the distances between them;
                              --grid-labels numbers draws them with their indices instead,
                              the numbers "x":[..] and "y":[..] use.
                              Storeys are drawn side by side; --storey draws one.
                              --rotate 90|180|270 turns it clockwise; --mirror flips it
                              left to right first, as plandl orient does.
                              --units us labels areas in ft² and lengths in feet and inches
  png <file> [-o file.png] [--width px | --scale n] [--grid] [--grid-labels dimensions|numbers]
      [--clearances] [--no-labels] [--issues] [--storey name] [--rotate deg] [--mirror]
      [--units metric|us] [--option name]
                              Render a plan as PNG, with the options of compile. Writes
                              <file>.png beside the plan unless -o is given (-o - for stdout).
                              ${DEFAULT_PNG_WIDTH}px wide by default; --scale multiplies the SVG's 1200px
  publish <file> [--force] [--json] [--option name]
                              Store the plan on plandl.com and print its editor link.
                              Anyone with the link can read the plan. A plan with errors
                              is not published unless --force is given. --option and
                              --no-option pick the options its links open with
  orient <file> [--rotate deg] [--mirror] [--write | -o file]
                              Rewrite the plan turned and/or mirrored, so "top" is the wall
                              drawn at the top. Its "inferred" values are dropped
  describe <file>             Write normalized resolved JSON
  hash <file>...              Print a plan's hash, its plandl.com id, for a building's "hash"
                              (with several files, each id is followed by its file)
  schema                      Print the JSON Schema of a plan
  defaults [--json]           List default wall thicknesses
  spec [<section>] [--main | --addons | --all]
                              Print the core of the specification: the syntax, every kind, the
                              essentials, an example and the workflow, then an index of sections.
                              With a section id (or --section id), print that section.
                              --main prints the main specification: the whole language and the
                              whole guide, all that an ordinary home needs. The section checks
                              lists every error, warning and advice. --addons lists the
                              add-ons (roofs, garages, plots and buildings, options) and, with
                              --all, prints them whole; --all alone prints everything
  guide [<section>] [--all]   Print the guide's index of sections (workflow, commands, standard
                              sizes, room-type rules, clearances, inference, the checks); a
                              section by its id; --all the whole guide
  version                     Print the CLI version and the PlanDL spec version it reads

A plan with options (keys that end in :group:option) is checked as its defaults pick them
and with each option picked in turn. On check, infer's errors, compile, png and describe,
--option <name> picks an option (repeat it for more) and --no-option <name> clears a
checkbox, and the plan is read with that selection alone. publish stores and checks
every option, and gives the selection to the links it prints (opt=).

--changes <file> (or - for stdin), on any command that reads a plan, applies that JSON
Merge Patch to the plan first.

A plot's buildings are built to plans of the same file, or to a plan named by its "hash":
the CLI looks for it in the .plandl.json files in the plot's folder and below, in the plan
cache, then on plandl.com; --offline, on any command that reads a plan, skips
plandl.com. --building Home=house.plandl.json builds the building named Home to that
file's plan instead, on any command that reads a plan.

Exit codes: 0 success; 1 the plan has errors (check --strict: or warnings; advice never), or
publish could not store it; 2 bad arguments or a file that cannot be read.
`;

/** A problem with the command line or the input file, not the plan: exit code 2. */
class InputError extends Error {}

/** This package's version, from its package.json (one level above dist/). */
function cliVersion(): string {
  try {
    return (JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as { version?: string }).version ?? "unknown";
  } catch {
    return "unknown";
  }
}

/** A patch that could not be applied: its errors, at its own lines. Nothing was changed. */
class ChangesError extends Error {
  constructor(readonly file: string, readonly diagnostics: Diagnostic[]) {
    super(`${file}: the changes were not applied.`);
  }
}

/** A file's text, or - for the standard input. */
function readText(file: string, what = "plan"): string {
  try {
    return readFileSync(file === "-" ? 0 : file, "utf8");
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    throw new InputError(code === "ENOENT" ? `${file}: no such file.` : code === "EISDIR" ? `${file} is a directory, not a ${what}.` : `cannot read ${file}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

/**
 * Reads, changes and resolves a plan. With --changes <file> in args, that JSON Merge Patch is applied first, and the
 * plan's diagnostics are at the changed plan's lines (and pointers, which a patch keeps).
 */
async function load(file: string, transform: (source: string) => string = (source) => source, args: string[] = []): Promise<{ plan: ResolvedPlan; document: PlanDocument; source: string; options: ResolveOptions; changes?: PlanChange[] }> {
  let text = readText(file);
  const changesFile = option(args, "--changes");
  if (args.includes("--changes") && !changesFile) throw new InputError("--changes needs a JSON Merge Patch file, or - for the standard input.");
  const patched = changesFile === undefined ? undefined : applyPatch(text, readText(changesFile, "patch"));
  if (patched) {
    if (patched.source === undefined) throw new ChangesError(changesFile === "-" ? "<stdin>" : changesFile!, patched.diagnostics);
    text = patched.source;
  }
  const source = transform(text);
  const parsed = parsePlan(source);
  // The plans a plot's sockets take are found by hash first: fetching may wait on the network, resolving does not.
  let find: Awaited<ReturnType<typeof planFinder>>;
  try {
    find = await planFinder(file, parsed.document, { offline: args.includes("--offline"), sockets: socketOptions(args) });
  } catch (error) {
    throw new InputError(error instanceof Error ? error.message : String(error));
  }
  const selection = selectionOption(parsed.document, args);
  const options = { ...(find ? placementOptions(find) : {}), ...(selection ? { selection } : {}) };
  const plan = resolvePlan(parsed.document, parsed.diagnostics, options);
  return { plan, document: parsed.document, source, options, ...(patched ? { changes: patched.changes } : {}) };
}

/**
 * --option <name> and --no-option <name>, in the order given, on top of the plan's default options: the selection to
 * read the plan with, or undefined when neither is given. InputError for a name that is no option of the plan.
 */
function selectionOption(document: PlanDocument, args: string[]): string[] | undefined {
  const flags = args.flatMap((argument, index) => argument === "--option" || argument === "--no-option" ? [{ on: argument === "--option", name: args[index + 1] }] : []);
  if (flags.length === 0) return undefined;
  const setup = optionSetup(document);
  let selection = defaultSelection(setup);
  for (const { on, name } of flags) {
    const flag = on ? "--option" : "--no-option";
    if (setup.options.length === 0) throw new InputError(`${flag}: this plan has no options (no key ends in :group:option).`);
    if (name === undefined || !setup.options.includes(name)) {
      throw new InputError(`${flag} needs one of the plan's options: ${setup.options.map(formatString).join(", ")}.`);
    }
    if (!on && setup.groupOf.get(name)!.pick === "ONE") {
      throw new InputError(`--no-option ${name}: ${name} is one of group ${setup.groupOf.get(name)!.name}'s radio buttons, so one of them is always picked. Pick another with --option.`);
    }
    selection = pickOption(setup, selection, name, on);
  }
  return selection;
}

function sameOptions(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((option, index) => option === b[index]);
}

/** --building Name=file.plandl.json, as often as a plot has buildings: the plan a building is built to, whatever its hash. --socket, its name in 0.10.0, still works. */
function socketOptions(args: string[]): Record<string, string> {
  const sockets: Record<string, string> = {};
  args.forEach((argument, index) => {
    if (argument !== "--building" && argument !== "--socket") return;
    const value = args[index + 1];
    const match = value ? /^([^=]+)=(.+)$/.exec(value) : null;
    if (!match) throw new InputError("--building takes a building's name and a plan's file: --building Home=house.plandl.json.");
    sockets[match[1]!] = match[2]!;
  });
  return sockets;
}

function errors(plan: ResolvedPlan): Diagnostic[] {
  return plan.diagnostics.filter((diagnostic) => diagnostic.severity === "error");
}

function warnings(plan: ResolvedPlan): Diagnostic[] {
  return plan.diagnostics.filter((diagnostic) => diagnostic.severity === "warning");
}

/** Advice: a matter of judgement, printed after the warnings and never failing --strict. */
function advice(plan: ResolvedPlan): Diagnostic[] {
  return plan.diagnostics.filter((diagnostic) => diagnostic.severity === "advice");
}

/** Whether a plan with errors resolved far enough to be drawn: its grid and some walls. */
function drawable(plan: ResolvedPlan): boolean {
  return plan.grid !== undefined && plan.walls.length > 0;
}

function count(amount: number, noun: string): string {
  return `${amount} ${noun}${amount === 1 ? "" : "s"}`;
}

/** An invalid plan: a summary line, then every diagnostic in source order, on stderr. */
function printDiagnostics(file: string, diagnostics: Diagnostic[]): void {
  const errorCount = diagnostics.filter((diagnostic) => diagnostic.severity === "error").length;
  const warningCount = diagnostics.filter((diagnostic) => diagnostic.severity === "warning").length;
  const adviceCount = diagnostics.filter((diagnostic) => diagnostic.severity === "advice").length;
  console.error(`${file}: invalid, ${count(errorCount, "error")}${warningCount > 0 ? `, ${count(warningCount, "warning")}` : ""}${adviceCount > 0 ? `, ${countAdvice(adviceCount)}` : ""}`);
  for (const diagnostic of diagnosticsByLine(diagnostics)) console.error(formatDiagnostic(file, diagnostic));
}

/**
 * --issues: the warnings, then the advice, with the numbers their marks have on the drawing, on stderr, so an SVG or PNG on stdout stays
 * whole. A warning without a mark says why.
 */
function printIssues(file: string, issues: Diagnostic[], storey: string | undefined): void {
  if (issues.length === 0) console.error(`${file}: no warnings or advice to mark`);
  issues.forEach((issue, index) => {
    const unmarked = !issue.place ? " (no mark: it is about no single place)"
      : storey !== undefined && issue.place.storey !== undefined && issue.place.storey !== storey ? ` (no mark here: it is on storey ${issue.place.storey})` : "";
    console.error(`${index + 1}. ${formatDiagnostic(file, issue)}${unmarked}`);
  });
}

/** --units metric|us: how the room table and the drawing show sizes. Metric unless given; InputError for anything else. */
function unitsOption(args: string[]): Units {
  if (!args.includes("--units")) return "metric";
  const units = parseUnits(option(args, "--units"));
  if (!units) throw new InputError("--units takes metric or us.");
  return units;
}

/**
 * --grid and --grid-labels dimensions|numbers: whether to draw the grid, and how its lines are labelled. --grid-labels
 * draws the grid on its own. Dimensions unless given; InputError for anything else.
 */
function gridOptions(args: string[]): { grid: boolean; gridLabels: GridLabels } {
  if (!args.includes("--grid-labels")) return { grid: args.includes("--grid"), gridLabels: "dimensions" };
  const gridLabels = parseGridLabels(option(args, "--grid-labels"));
  if (!gridLabels) throw new InputError("--grid-labels takes dimensions or numbers.");
  return { grid: true, gridLabels };
}

function option(args: string[], name: string, short?: string): string | undefined {
  const index = args.findIndex((argument) => argument === name || argument === short);
  return index >= 0 ? args[index + 1] : undefined;
}

/** A positive number option, or undefined when absent; InputError when it is malformed or above max. */
function numberOption(args: string[], name: string, max: number): number | undefined {
  if (!args.includes(name)) return undefined;
  const value = Number(option(args, name));
  if (!Number.isFinite(value) || value <= 0 || value > max) throw new InputError(`${name} takes a number above 0 and at most ${max}.`);
  return value;
}

/** <file> without .plandl.json, plus .<storey> when one storey is drawn, plus .png. */
function defaultPngPath(file: string, storey: string | undefined): string {
  return `${file.replace(/\.plandl(\.json)?$/i, "").replace(/\.json$/i, "")}${storey ? `.${storey}` : ""}.png`;
}

/**
 * plandl publish: check the plan, store it on plandl.com, print the editor link. The plan is stored with every option
 * and checked in every one, as check does; --option and --no-option pick the options its links open with (opt=).
 */
async function publish(file: string, rest: string[]): Promise<number> {
  const flags = new Set(rest.flatMap((argument, index) => argument === "--option" || argument === "--no-option" ? [index, index + 1] : []));
  const { plan, source, document } = await load(file, undefined, rest.filter((_, index) => !flags.has(index)));
  const selection = selectionOption(document, rest);
  const chosen = selection && !sameOptions(selection, defaultSelection(optionSetup(document))) ? `?2d&opt=${selection.join(",")}` : "";
  const json = rest.includes("--json");
  const errorCount = errors(plan).length;
  if (errorCount > 0 && !rest.includes("--force")) {
    printDiagnostics(file, plan.diagnostics);
    console.error(`plandl: ${file} was not published: fix the errors above (plandl check lists them), or publish it anyway with --force.`);
    return 1;
  }
  const bytes = planBytesOf(source);
  if (bytes.length >= MAX_PLAN_BYTES) {
    console.error(`plandl: ${file} was not published: it is ${bytes.length} bytes, and plandl.com stores plans under ${MAX_PLAN_BYTES} bytes.`);
    return 1;
  }
  const id = planId(bytes);
  const result = await uploadPlan(bytes);
  if (result.status === "unreachable") {
    console.error(`plandl: ${file} was not published: plandl.com could not be reached (${result.message}).`);
    return 1;
  }
  if (result.status === "refused") {
    const hint = result.code === 422 ? " plandl.com may read an older PlanDL than this CLI; remove what it names, or try again once plandl.com is updated." : "";
    console.error(`plandl: plandl.com refused ${file} (HTTP ${result.code}): ${result.message}${/[.!?]$/.test(result.message) ? "" : "."}${hint}`);
    return 1;
  }
  if (result.id !== id) {
    console.error(`plandl: plandl.com stored ${file} as ${result.id}, but its bytes hash to ${id}; not using that link.`);
    return 1;
  }
  const editor = `${EDITOR_URL}${id}${chosen}`;
  const view = `${VIEW_URL}${id}${chosen}`;
  const text = `${PLAN_URL}${id}`;
  const warned = warnings(plan).length;
  const advised = advice(plan).length;
  if (json) {
    console.log(JSON.stringify({ id, created: result.created, editor, view, plan: text, ...(selection ? { options: selection } : {}), errors: errorCount, warnings: warned, advice: advised }, null, 2));
  } else {
    const issues = [errorCount > 0 ? count(errorCount, "error") : "", warned > 0 ? count(warned, "warning") : "", advised > 0 ? countAdvice(advised) : ""].filter(Boolean).join(" and ");
    console.log(`${file}: ${result.created ? "published" : "already published"}${issues ? `, with ${issues}` : ""}. Anyone with the link can open it.`);
    console.log(`Editor: ${editor}`);
    if (selection) console.log(`View: ${view}${chosen ? "" : " (the plan's default options)"}`);
    console.log(`Plan text: ${text}`);
    if (document.definitions.some((definition) => definition.kind === "socket" && definition.hash)) {
      console.log("Its buildings take their plans by hash: publish each of those too, so the link shows them.");
    }
  }
  return 0;
}

/** What plandl spec and plandl guide print: the core or an index, one section, or a whole part of the specification. */
function specText(command: "spec" | "guide", args: string[]): string {
  const usage = command === "spec" ? "[<section> | --section <section>] [--main | --addons | --all]" : "[<section> | --section <section>] [--all]";
  const options = command === "spec" ? ["--all", "--section", "--main", "--addons"] : ["--all", "--section"];
  const sectionAt = args.indexOf("--section");
  const named = sectionAt >= 0 ? args[sectionAt + 1] : args.find((argument) => !argument.startsWith("-"));
  const unknown = args.find((argument, index) => argument.startsWith("-") && !options.includes(argument) && (sectionAt < 0 || index !== sectionAt + 1));
  if (unknown) throw new InputError(`${command}: unknown option ${unknown}. Use plandl ${command} ${usage}.`);
  if (sectionAt >= 0 && (!named || named.startsWith("-"))) throw new InputError(`${command}: --section needs a section id: ${SPEC_SECTIONS.map((entry) => entry.id).join(", ")}.`);
  const [all, main, addons] = ["--all", "--main", "--addons"].map((option) => args.includes(option));
  if (named !== undefined) {
    if (all || main || addons) throw new InputError(`${command}: give a section or ${all ? "--all" : main ? "--main" : "--addons"}, not both.`);
    const found = specSection(named);
    if (!found) throw new InputError(`${command}: no section ${named}. The sections are ${SPEC_SECTIONS.map((entry) => entry.id).join(", ")}.`);
    return found.text;
  }
  if (main && (all || addons)) throw new InputError(`${command}: --main is the main specification on its own; leave out ${addons ? "--addons" : "--all"}, or write --all for the main specification, the checks and the add-ons.`);
  if (command === "guide") return all ? PLANDL_GUIDE : PLANDL_GUIDE_INDEX;
  if (main) return PLANDL_MAIN;
  if (addons) return all ? PLANDL_ADDONS : PLANDL_ADDONS_INDEX;
  return all ? `${PLANDL_MAIN}\n${PLANDL_CHECKS}\n${PLANDL_ADDONS}` : PLANDL_CORE;
}

export async function runCli(args: string[]): Promise<number> {
  const [command, ...rest] = args;
  if (rest.includes("--help") || rest.includes("-h")) {
    process.stdout.write(USAGE);
    return 0;
  }
  try {
    if (command === "version" || command === "--version" || command === "-v") {
      console.log(`plandl ${cliVersion()}, ${SPEC_LABEL}`);
      return 0;
    }
    if (command === "spec" || command === "guide") {
      process.stdout.write(specText(command, rest));
      return 0;
    }
    if (command === "schema") {
      console.log(JSON.stringify(planSchema(), null, 2));
      return 0;
    }
    if (command === "defaults") {
      if (rest.includes("--json")) {
        console.log(JSON.stringify(DEFAULT_DEFINITIONS, null, 2));
      } else {
        for (const entry of DEFAULT_DEFINITIONS) {
          // As a plan's "default" writes it: a length is a number of millimetres.
          console.log(`"${entry.name.toLowerCase()}":${entry.value}  ${entry.description}, mm`);
        }
      }
      return 0;
    }
    if (command === "infer") {
      const file = rest[0];
      if (!file || file.startsWith("-")) {
        process.stderr.write(USAGE);
        return 2;
      }
      const { plan, source, options } = await load(file, undefined, rest);
      if (errors(plan).length > 0) {
        printDiagnostics(file, plan.diagnostics);
        return 1;
      }
      const result = inferPlan(source, options).source!;
      const output = rest.includes("--write") ? file : option(rest, "--output", "-o");
      if (output) {
        const path = resolve(output);
        mkdirSync(dirname(path), { recursive: true });
        writeFileSync(path, result);
        console.log(output);
      } else {
        process.stdout.write(result);
      }
      return 0;
    }
    if (command === "apply") {
      const [file, changes] = rest;
      if (!file || file.startsWith("-") || !changes || (changes.startsWith("-") && changes !== "-")) {
        process.stderr.write(USAGE);
        return 2;
      }
      const { plan, source, changes: changed = [] } = await load(file, undefined, [...rest.slice(2), "--changes", changes]);
      if (errors(plan).length > 0 && !rest.includes("--force")) {
        printDiagnostics(file, plan.diagnostics);
        console.error(`plandl: the patch was not applied to ${file}: the changed plan has the errors above. Change the patch, or apply it anyway with --force.`);
        return 1;
      }
      // What the patch did, object by object: a key it wrote that was taken changed that object rather than adding one.
      console.error(changed.length === 0 ? "plandl: the patch changes nothing." : changed.map(({ change, pointer, fields }) => `${change} ${pointer}${fields ? ` (${fields.join(", ")})` : ""}`).join("\n"));
      const output = rest.includes("--write") ? file : option(rest, "--output", "-o");
      if (output) {
        const path = resolve(output);
        mkdirSync(dirname(path), { recursive: true });
        writeFileSync(path, source);
        console.log(output);
      } else {
        process.stdout.write(source);
      }
      return errors(plan).length > 0 ? 1 : 0;
    }
    if (command === "publish") {
      const file = rest[0];
      if (!file || file.startsWith("-")) {
        process.stderr.write(USAGE);
        return 2;
      }
      return await publish(file, rest);
    }
    if (command === "hash") {
      const files = rest.filter((argument) => !argument.startsWith("-"));
      if (files.length === 0) {
        process.stderr.write(USAGE);
        return 2;
      }
      for (const file of files) {
        let text: string;
        try {
          text = readFileSync(file, "utf8");
        } catch (error) {
          const code = (error as NodeJS.ErrnoException).code;
          throw new InputError(code === "ENOENT" ? `${file}: no such file.` : `cannot read ${file}: ${error instanceof Error ? error.message : String(error)}`);
        }
        console.log(files.length === 1 ? hashOf(text) : `${hashOf(text)}  ${file}`);
      }
      return 0;
    }
    if (command === "orient") {
      const file = rest[0];
      if (!file || file.startsWith("-")) {
        process.stderr.write(USAGE);
        return 2;
      }
      const { plan, source } = await load(file, undefined, rest);
      if (errors(plan).length > 0) {
        printDiagnostics(file, plan.diagnostics);
        return 1;
      }
      const rotation = option(rest, "--rotate");
      const rotate = rotation === undefined ? 0 : Number(rotation);
      if (![0, 90, 180, 270].includes(rotate)) {
        console.error("plandl: --rotate takes 0, 90, 180 or 270 (degrees clockwise).");
        return 2;
      }
      const result = orientPlan(source, rotate / 90, rest.includes("--mirror"));
      if (result === undefined) throw new Error(`${file} could not be turned.`);
      const output = rest.includes("--write") ? file : option(rest, "--output", "-o");
      if (output) {
        const path = resolve(output);
        mkdirSync(dirname(path), { recursive: true });
        writeFileSync(path, result);
        console.log(output);
      } else {
        process.stdout.write(result);
      }
      return 0;
    }
    if (command === "check" || command === "lint" || command === "compile" || command === "png" || command === "describe") {
      const file = rest[0];
      if (!file || file.startsWith("-")) {
        process.stderr.write(USAGE);
        return 2;
      }
      const units = unitsOption(rest);
      const { plan } = await load(file, undefined, rest);
      const diagnostics = errors(plan);
      if (command === "describe") {
        console.log(JSON.stringify(plan, null, 2));
        return diagnostics.length > 0 ? 1 : 0;
      }
      if (command === "check" || command === "lint") {
        const warned = warnings(plan);
        const advised = advice(plan);
        // Warnings, then advice, each in source order.
        const issues = issuesOf(plan.diagnostics);
        const strict = rest.includes("--strict");
        if (rest.includes("--json")) {
          // As check prints them, each warning and piece of advice with its number on plandl png --issues and its
          // problem. An invalid plan's drawing marks its errors: they are the ones numbered then. problems counts the
          // warnings' (or the errors'), not the advice's.
          const numbered = numberWarnings(diagnostics.length > 0 ? placedErrors(plan) : issues);
          console.log(JSON.stringify({
            valid: diagnostics.length === 0,
            version: plan.version,
            warnings: warned.length,
            advice: advised.length,
            problems: new Set(numbered.filter(({ severity }) => severity !== "advice").map(({ problem }) => problem)).size,
            diagnostics: diagnostics.length > 0 ? [...numbered, ...issues] : numbered,
            summary: diagnostics.length === 0 ? summarizePlan(plan) : undefined,
            coverage: diagnostics.length === 0 ? coverageOf(plan) : undefined
          }, null, 2));
        } else if (diagnostics.length === 0) {
          const counted = countIssues(issues);
          console.log(`${file}: valid${counted ? `, ${counted}` : ""}`);
          for (const issue of issues) console.log(formatDiagnostic(file, issue));
          if (!rest.includes("--quiet")) console.log(`\n${coverageReport(plan)}\n\n${roomTable(plan, units)}`);
        } else {
          printDiagnostics(file, plan.diagnostics);
        }
        if (diagnostics.length > 0) return 1;
        return strict && warned.length > 0 ? 1 : 0;
      }
      // An invalid plan is drawn only to mark what is wrong with it, and only if it resolved far enough to draw.
      const marking = rest.includes("--issues");
      if (diagnostics.length > 0 && (!marking || !drawable(plan))) {
        printDiagnostics(file, plan.diagnostics);
        return 1;
      }
      const storey = option(rest, "--storey");
      if (rest.includes("--storey")) {
        const names = plan.storeys?.map((entry) => entry.name) ?? [];
        if (!storey || !names.includes(storey)) {
          console.error(names.length > 0
            ? `plandl: --storey needs one of: ${names.join(", ")}.`
            : "plandl: --storey needs a plan with STOREY lines; this plan has a single storey.");
          return 2;
        }
      }
      const rotation = option(rest, "--rotate");
      const rotate = rotation === undefined ? 0 : Number(rotation);
      if (![0, 90, 180, 270].includes(rotate)) {
        console.error("plandl: --rotate takes 0, 90, 180 or 270 (degrees clockwise).");
        return 2;
      }
      const mirror = rest.includes("--mirror");
      const drawn = rotate === 0 && !mirror ? plan : (await load(file, (source) => orientPlan(source, rotate / 90, mirror) ?? source, rest)).plan;
      // The warnings of the plan as written, whose walls and lines the author knows, marked where the turned drawing has them.
      // Of an invalid plan, its errors, numbered with nothing else.
      const marked = diagnostics.length > 0 ? placedErrors(plan) : issuesOf(plan.diagnostics);
      const issues = marking ? diagnosticsInOrder(marked).map((issue) => orientDiagnostic(issue, plan, rotate as PlanRotation, mirror)) : undefined;
      let svg: string;
      try {
        svg = renderSvg(drawn, { ...gridOptions(rest), clearances: rest.includes("--clearances"), labels: !rest.includes("--no-labels"), storey, units, ...(issues ? { issues } : {}) });
      } catch (error) {
        if (diagnostics.length === 0) throw error;
        printDiagnostics(file, plan.diagnostics);
        return 1;
      }
      if (issues) printIssues(file, issues, storey);
      const done = diagnostics.length > 0 ? 1 : 0;
      if (command === "png") {
        const width = numberOption(rest, "--width", MAX_PNG_WIDTH);
        const scale = numberOption(rest, "--scale", MAX_PNG_WIDTH / 1200);
        if (width !== undefined && scale !== undefined) throw new InputError("give --width or --scale, not both.");
        const { png } = renderPng(svg, { width: width === undefined ? undefined : Math.round(width), scale });
        const output = option(rest, "--output", "-o") ?? defaultPngPath(file, storey);
        if (output === "-") {
          process.stdout.write(png);
        } else {
          const path = resolve(output);
          mkdirSync(dirname(path), { recursive: true });
          writeFileSync(path, png);
          console.log(output);
        }
        return done;
      }
      const output = option(rest, "--output", "-o");
      // -o - is the standard output, as for png.
      if (output && output !== "-") {
        const path = resolve(output);
        mkdirSync(dirname(path), { recursive: true });
        writeFileSync(path, svg);
        console.log(output);
      } else {
        process.stdout.write(svg);
      }
      return done;
    }
    process.stderr.write(USAGE);
    return command === undefined || command === "help" || command === "--help" || command === "-h" ? 0 : 2;
  } catch (error) {
    if (error instanceof ChangesError) {
      const count = error.diagnostics.filter((diagnostic) => diagnostic.severity === "error").length;
      console.error(`${error.file}: not applied, ${count} ${count === 1 ? "error" : "errors"}; nothing was changed`);
      for (const diagnostic of diagnosticsByLine(error.diagnostics)) console.error(formatDiagnostic(error.file, diagnostic));
      return 1;
    }
    console.error(`plandl: ${error instanceof Error ? error.message : String(error)}`);
    return error instanceof InputError ? 2 : 1;
  }
}
