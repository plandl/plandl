// What the 3D view's place says when the model cannot be shown (stage.ts). three.js's own words for a browser without
// WebGL ("Error creating WebGL context") mean nothing to a reader, so they are told what is missing and that 2D works.

export const NO_WEBGL = "The 3D view needs WebGL, which this browser does not have or has turned off. 2D shows the plan.";

/** The words for an error that kept the 3D view from showing. */
export function threeFailure(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  return /webgl/i.test(message) ? NO_WEBGL : message;
}
