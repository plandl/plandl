// What came after PlanDL 1.0, and the version a plan that uses it names. "version" is the oldest version that has all a
// plan uses, so an older compiler says it cannot read the plan rather than reading it wrong.

import type { Diagnostic } from "../types.js";
import { BASE_VERSION, SUPPORTED_VERSIONS } from "../version.js";
import { isObject, kindOf, pointer, type JsonObject } from "./keys.js";

/** Each addition to a plan's own keys, with the version it came in. */
const ADDED: ReadonlyArray<{ version: string; key: string }> = [{ version: "1.1", key: "apartment" }];

/** An error at what came in a later version than the plan names; undefined when it names one that has all it uses. */
export function tooNew(json: JsonObject): Diagnostic | undefined {
  const named = json.version === undefined ? BASE_VERSION : json.version;
  const at = SUPPORTED_VERSIONS.indexOf(named);
  // A version this compiler does not read is told on its own.
  if (at === -1) return undefined;
  for (const [key, plan] of Object.entries(json)) {
    if (kindOf(key) !== "plan" || !isObject(plan)) continue;
    const added = ADDED.find((one) => one.key in plan && SUPPORTED_VERSIONS.indexOf(one.version) > at);
    if (!added) continue;
    return {
      code: "VERSION_TOO_OLD",
      message: `"${added.key}" came in PlanDL ${added.version}, and the plan ${json.version === undefined ? `has no "version", so it is read as ${BASE_VERSION}` : `says "version":"${named}"`}. Write "version":"${added.version}".`,
      severity: "error",
      location: { line: 1, column: 1, pointer: pointer(key, added.key) }
    };
  }
  return undefined;
}
