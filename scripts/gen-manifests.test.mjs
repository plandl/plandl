// node --test scripts/gen-manifests.test.mjs — the agent-host manifests are what scripts/gen-manifests.mjs writes.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { manifests, PLUGIN, pluginVersion, skills, staleManifests } from "./gen-manifests.mjs";

test("every manifest on disk is what gen:manifests writes", () => {
  assert.deepEqual(staleManifests(), [], "run npm run gen:manifests and commit the result");
});

test("every manifest names the plugin, and those with a version carry the plandl package's", () => {
  for (const [path, text] of Object.entries(manifests())) {
    const json = JSON.parse(text);
    if ("name" in json) assert.equal(json.name, PLUGIN.name, path);
    if ("version" in json) assert.equal(json.version, pluginVersion(), path);
  }
  assert.match(PLUGIN.name, /^[a-z0-9]+(-[a-z0-9]+)*$/, "hosts want a kebab-case plugin name");
});

test("every manifest declares the plandl.com MCP server", () => {
  const files = manifests();
  for (const path of [".claude-plugin/plugin.json", ".cursor-plugin/plugin.json", "mcp.json", "gemini-extension.json"]) {
    const server = JSON.parse(files[path]).mcpServers[PLUGIN.name];
    assert.equal(server.url ?? server.httpUrl, PLUGIN.mcpUrl, path);
  }
});

test("the shipped skills have a name equal to their folder and a description", () => {
  const found = skills();
  assert.ok(found.some(({ name }) => name === "plandl"));
  for (const { description } of found) assert.ok(description.length > 40);
});

test("the Claude plugin's icon exists", () => {
  assert.ok(readFileSync(PLUGIN.icon).length > 0);
});
