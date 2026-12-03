// The version of the PlanDL language specification. A plan names the version it is written against on its first line:
// VERSION 1.0. Version 1.0 is a work in progress: features are still being added to it before it is released.

/** The spec version this compiler implements, and the one a plan without a VERSION line is read as. */
export const SPEC_VERSION = "1.0";

/** Every spec version this compiler reads, oldest first. */
export const SUPPORTED_VERSIONS: readonly string[] = [SPEC_VERSION];

/** Whether SPEC_VERSION is still a draft that may change before it is released. */
export const SPEC_WORK_IN_PROGRESS = true;

/** "PlanDL 1.0", or "PlanDL 1.0 (work in progress)" while the spec is a draft. */
export const SPEC_LABEL = `PlanDL ${SPEC_VERSION}${SPEC_WORK_IN_PROGRESS ? " (work in progress)" : ""}`;
