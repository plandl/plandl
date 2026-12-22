// The npm packages, published together at one version, in dependency order. In a file of its own so that a script can
// read the list without running scripts/check-packages.mjs.
export const PACKAGES = [
  { name: "@plandl/core", dir: "modules/core" },
  { name: "@plandl/svg", dir: "modules/renderer" },
  { name: "@plandl/3d", dir: "modules/renderer-3d" },
  { name: "@plandl/viewer", dir: "modules/viewer" },
  { name: "plandl", dir: "packages/plandl" }
];
