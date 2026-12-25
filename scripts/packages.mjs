// The npm packages of this repository, published together at one version, in dependency order. In a file of its own so
// that a script can read the list without running scripts/check-packages.mjs.
export const PACKAGES = [
  { name: "@plandl/core", dir: "modules/core" },
  { name: "plandl", dir: "packages/plandl" }
];
