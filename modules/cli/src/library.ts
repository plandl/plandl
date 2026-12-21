// Finding a placed plan by its hash. A PLAN line names a plan by its plandl.com id, base58(SHA-256) of its bytes, so a
// plan found anywhere is the right one once its bytes hash to that id. The CLI looks, in order:
//   1. in the .plandl.json files in the placing plan's folder and every folder below it (not hidden ones or node_modules);
//   2. in the plan cache, PLANDL_CACHE_DIR or ~/.cache/plandl/plans (XDG_CACHE_HOME is honoured), as <id>.plandl.json;
//   3. on plandl.com, at PLAN_URL + id, unless --offline; a plan fetched there is checked and kept in the cache.
// Every text is checked against its hash, so what a plan places never depends on where it was found.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, relative, resolve, sep } from "node:path";
import type { PlanDocument } from "@plandl/core/internal";
import type { FoundPlan, PlanFinder } from "@plandl/core/internal";
import { PLAN_URL, planBytesOf, planId } from "./plandl-com.js";

/** Folders below the placing plan's folder are searched to this depth, and at most this many files are read. */
const MAX_DEPTH = 8;
const MAX_FILES = 5000;

export interface FinderOptions {
  /** Do not ask plandl.com. */
  offline?: boolean;
  /** Plans to build a plot's buildings to, by the building's name, whatever its hash: plandl check --building Home=house.plandl.json. Paths as given. */
  sockets?: Record<string, string>;
}

/** The plan cache folder: PLANDL_CACHE_DIR, or plandl/plans under XDG_CACHE_HOME or ~/.cache. */
export function cacheDirectory(): string {
  if (process.env.PLANDL_CACHE_DIR) return process.env.PLANDL_CACHE_DIR;
  return join(process.env.XDG_CACHE_HOME || join(homedir(), ".cache"), "plandl", "plans");
}

/** Where plan texts are fetched from: PLAN_URL, or PLANDL_COM_PLAN_URL for testing. */
function planUrl(): string {
  return process.env.PLANDL_COM_PLAN_URL ?? PLAN_URL;
}

/** Every .plandl.json file in `folder` and below, in sorted order so the first of two identical files is always the same. */
function planFiles(folder: string): string[] {
  const found: string[] = [];
  const walk = (directory: string, depth: number): void => {
    let entries;
    try {
      entries = readdirSync(directory, { withFileTypes: true });
    } catch {
      return;
    }
    entries.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    for (const entry of entries) {
      if (found.length >= MAX_FILES) return;
      if (entry.name.startsWith(".") || entry.name === "node_modules") continue;
      const path = join(directory, entry.name);
      if (entry.isDirectory() && depth < MAX_DEPTH) walk(path, depth + 1);
      else if (entry.isFile() && entry.name.endsWith(".plandl.json")) found.push(path);
    }
  };
  walk(folder, 0);
  return found;
}

function readText(path: string): string | undefined {
  try {
    return readFileSync(path, "utf8");
  } catch {
    return undefined;
  }
}

/** The id of a plan's text, as plandl.com gives it. */
export function hashOf(text: string): string {
  return planId(planBytesOf(text));
}

async function fetchPlan(hash: string): Promise<{ text: string } | { reason: string }> {
  let response: Response;
  try {
    response = await fetch(`${planUrl()}${hash}`, { signal: AbortSignal.timeout(20000) });
  } catch (error) {
    const cause = (error as { cause?: { message?: string } }).cause?.message;
    return { reason: `plandl.com could not be reached: ${cause ?? (error instanceof Error ? error.message : String(error))}` };
  }
  if (response.status === 404) return { reason: "plandl.com has no plan with that id" };
  if (!response.ok) return { reason: `plandl.com answered HTTP ${response.status}` };
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (planId(bytes) !== hash) return { reason: "plandl.com sent a plan whose bytes do not hash to that id" };
  return { text: new TextDecoder().decode(bytes) };
}

/**
 * Finds the plans a plot's BUILDING lines name by HASH, before it is resolved (resolving is synchronous; fetching is
 * not), and the plans options.sockets gives for sockets by name. `file` is the plot's path as given; paths in messages
 * are relative to its folder. Throws when options.sockets names a socket the plot has not, or a file it cannot read.
 */
export async function planFinder(file: string, document: PlanDocument, options: FinderOptions = {}): Promise<PlanFinder | undefined> {
  const sockets = document.definitions.filter((definition) => definition.kind === "socket" && definition.socketType === "BUILDING");
  const given = new Map<string, FoundPlan>();
  for (const [name, path] of Object.entries(options.sockets ?? {})) {
    if (!sockets.some((definition) => definition.kind === "socket" && definition.name === name)) {
      const names = sockets.map((definition) => (definition.kind === "socket" ? definition.name : ""));
      throw new Error(`--building ${name}=${path}: ${file} has no building named ${name}${names.length > 0 ? `; its buildings are ${names.join(", ")}` : document.plot ? ", and no buildings" : ", which is a plan, not a plot"}.`);
    }
    const text = readText(resolve(path));
    if (text === undefined) throw new Error(`--building ${name}=${path}: cannot read ${path}.`);
    given.set(name, { source: text, origin: path });
  }
  const wanted = [...new Set(sockets.flatMap((definition) => (definition.kind === "socket" && definition.hash && !given.has(definition.name) ? [definition.hash] : [])))];
  if (wanted.length === 0 && given.size === 0) return undefined;
  const folder = dirname(resolve(file));
  const shown = dirname(file);
  const found = new Map<string, FoundPlan>();
  const missing = new Map<string, string>();

  const files = planFiles(folder).filter((path) => path !== resolve(file));
  for (const path of files) {
    const text = readText(path);
    if (text === undefined) continue;
    const id = hashOf(text);
    if (!wanted.includes(id) || found.has(id)) continue;
    found.set(id, { source: text, origin: relative(folder, path).split(sep).join("/") });
  }

  const cache = cacheDirectory();
  const local = `in the ${files.length} .plandl.json file${files.length === 1 ? "" : "s"} in ${shown === "." ? "this folder" : `${shown}/`} and the folders below it, and in the plan cache`;
  for (const hash of wanted) {
    if (found.has(hash)) continue;
    const cached = readText(join(cache, `${hash}.plandl.json`));
    if (cached !== undefined && hashOf(cached) === hash) {
      found.set(hash, { source: cached, origin: "plandl.com" });
      continue;
    }
    if (options.offline) {
      missing.set(hash, `${local}; plandl.com was not asked (--offline)`);
      continue;
    }
    const fetched = await fetchPlan(hash);
    if ("text" in fetched) {
      found.set(hash, { source: fetched.text, origin: "plandl.com" });
      try {
        mkdirSync(cache, { recursive: true });
        writeFileSync(join(cache, `${hash}.plandl.json`), fetched.text);
      } catch {
        // A cache that cannot be written only means fetching again next time.
      }
      continue;
    }
    missing.set(hash, `${local}, and on plandl.com (${fetched.reason})`);
  }
  return (hash, socket) => given.get(socket) ?? (hash === undefined ? undefined : found.get(hash) ?? { missing: missing.get(hash) ?? local });
}
