// The version of the PlanDL language specification. A plan names the oldest version that has all it uses:
// "version":"1.0". Version 1.0 was released on 31 December 2026. A later 1.x adds to it, and reads every 1.0 plan as it
// was. Version 1.1 adds apartments.

/** The spec version this compiler implements. */
export const SPEC_VERSION = "1.1";

/** The version a plan that names none is read as, and the one a plan that uses nothing newer names. */
export const BASE_VERSION = "1.0";

/** Every spec version this compiler reads, oldest first. */
export const SUPPORTED_VERSIONS: readonly string[] = [BASE_VERSION, SPEC_VERSION];

/** Whether SPEC_VERSION is still a draft that may change before it is released: 1.0 no longer is. */
export const SPEC_WORK_IN_PROGRESS = false;

/** "PlanDL 1.1", or "PlanDL 1.1 (work in progress)" while the spec is a draft. */
export const SPEC_LABEL = `PlanDL ${SPEC_VERSION}${SPEC_WORK_IN_PROGRESS ? " (work in progress)" : ""}`;
