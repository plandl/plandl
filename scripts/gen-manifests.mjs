// Writes the manifest each agent host reads to install PlanDL as a plugin or extension, from one source: PLUGIN below,
// the skills in skills/<name>/SKILL.md, and the version of the plandl package. Never edit the files it writes; edit
// PLUGIN or a skill and run `npm run gen:manifests`. `npm test` fails when a written file differs from what this writes.
//
//   .claude-plugin/plugin.json       Claude Code plugin (https://code.claude.com/docs/en/plugins-reference)
//   .claude-plugin/marketplace.json  Claude Code marketplace, so `/plugin install plandl --marketplace plandl/plandl`
//                                    works; Codex reads it too
//   .cursor-plugin/plugin.json       Cursor plugin (https://cursor.com/docs/plugins)
//   plugin.json, mcp.json            the portable Agent Plugins 1.0 manifest and its MCP file, read by Codex
//                                    (https://developers.openai.com/codex/plugins/build, https://agent-plugins.org)
//   gemini-extension.json            Gemini CLI extension (https://geminicli.com/docs/extensions/reference/)
//
// The repository root is the plugin root for every host, as it already was for Claude Code: each host finds the
// skills in skills/<name>/SKILL.md on its own. Each manifest declares the plandl.com MCP server in its host's shape.
// The version is the plandl package's, so a host updates the plugin when a release changes it, and not for skill
// edits on main that describe a CLI not yet published. `npm run release` runs this after setting the version.
//
//   npm run gen:manifests             write the files
//   npm run gen:manifests -- --check  write nothing; exit 1 and name each file that differs
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");

export const PLUGIN = {
  name: "plandl",
  displayName: "PlanDL",
  description:
    "Design, check and draw floor plans with PlanDL, an LLM-first language for house layouts. Adds the PlanDL skill (write a plan, check it with the plandl CLI, render it to PNG or SVG), a second skill that traces a picture of a floor plan and compares the two, and the plandl.com MCP server (load, save, check and draw plans, open them in an app to view in 2D and 3D and edit, and change the plan open in your editor, all with no sign-in; and turn a picture of a floor plan into one, with a free account).",
  shortDescription: "Design, check, draw and trace floor plans with PlanDL: two skills plus the plandl.com MCP server.",
  author: { name: "Dmitry Degtyarev", email: "contact@plandl.com", url: "https://plandl.org" },
  owner: { name: "PlanDL", email: "contact@plandl.com" },
  homepage: "https://plandl.org/",
  repository: "https://github.com/plandl/plandl",
  license: "MIT",
  icon: "./.claude-plugin/icon.png",
  privacyPolicyUrl: "https://plandl.com/privacy",
  keywords: ["floor-plan", "floorplan", "architecture", "house", "layout", "dsl", "svg", "mcp"],
  category: "design",
  mcpUrl: "https://plandl.com/mcp",
};

/** The version of the plandl package, which every manifest carries. */
export function pluginVersion() {
  return JSON.parse(readFileSync(join(root, "packages/plandl/package.json"), "utf8")).version;
}

/** The skills in skills/<name>/SKILL.md, each checked to have a name equal to its folder and a description. */
export function skills() {
  return readdirSync(join(root, "skills"), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map(({ name: folder }) => {
      const text = readFileSync(join(root, "skills", folder, "SKILL.md"), "utf8");
      const front = /^---\n([\s\S]*?)\n---\n/.exec(text)?.[1];
      if (!front) throw new Error(`skills/${folder}/SKILL.md: no front matter`);
      const field = (key) => new RegExp(`^${key}:\\s*(.+)$`, "m").exec(front)?.[1].trim();
      const name = field("name");
      const description = field("description");
      if (name !== folder) throw new Error(`skills/${folder}/SKILL.md: name is ${name}, the folder is ${folder}`);
      if (!description) throw new Error(`skills/${folder}/SKILL.md: no description`);
      return { name, description };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Every manifest, as a map from its path in the repository to its exact text. */
export function manifests() {
  if (skills().length === 0) throw new Error("skills/: no skill to ship");
  const version = pluginVersion();
  const p = PLUGIN;
  const identity = {
    name: p.name,
    version,
    description: p.description,
    author: p.author,
    homepage: p.homepage,
    repository: p.repository,
    license: p.license,
    keywords: p.keywords,
  };
  const files = {
    ".claude-plugin/plugin.json": {
      ...identity,
      displayName: p.displayName,
      icon: p.icon,
      privacyPolicyUrl: p.privacyPolicyUrl,
      mcpServers: { [p.name]: { type: "http", url: p.mcpUrl } },
    },
    ".claude-plugin/marketplace.json": {
      name: p.name,
      owner: p.owner,
      metadata: { description: "PlanDL: an LLM-first language for floor plans, with its skill and MCP server." },
      plugins: [
        {
          name: p.name,
          source: "./",
          description: p.shortDescription,
          homepage: p.homepage,
          repository: p.repository,
          license: p.license,
          category: p.category,
          keywords: p.keywords,
        },
      ],
    },
    // A manifest field replaces Cursor's folder discovery for that component, so mcpServers here means Cursor does not
    // read the root mcp.json, whose `type` is the Agent Plugins spelling. Cursor infers a remote server from `url`.
    ".cursor-plugin/plugin.json": {
      ...identity,
      author: { name: p.author.name, email: p.author.email },
      logo: p.icon,
      mcpServers: { [p.name]: { url: p.mcpUrl } },
    },
    "plugin.json": { $schema: "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json", ...identity },
    "mcp.json": {
      $schema: "https://agent-plugins.org/schemas/1.0.0/mcp.schema.json",
      mcpServers: { [p.name]: { type: "streamable-http", url: p.mcpUrl } },
    },
    // httpUrl is Gemini CLI's key for a streamable-HTTP server; its `url` means SSE.
    "gemini-extension.json": {
      name: p.name,
      version,
      description: p.description,
      mcpServers: { [p.name]: { httpUrl: p.mcpUrl } },
    },
  };
  return Object.fromEntries(Object.entries(files).map(([path, json]) => [path, `${JSON.stringify(json, null, 2)}\n`]));
}

/** The paths whose file on disk differs from what manifests() writes. */
export function staleManifests() {
  return Object.entries(manifests())
    .filter(([path, text]) => !existsSync(join(root, path)) || readFileSync(join(root, path), "utf8") !== text)
    .map(([path]) => path);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes("--check")) {
    const stale = staleManifests();
    for (const path of stale) console.error(`${path} differs from what scripts/gen-manifests.mjs writes`);
    if (stale.length) {
      console.error("Run npm run gen:manifests and commit the result.");
      process.exit(1);
    }
    console.log(`${Object.keys(manifests()).length} manifests up to date`);
  } else {
    for (const [path, text] of Object.entries(manifests())) {
      mkdirSync(dirname(join(root, path)), { recursive: true });
      writeFileSync(join(root, path), text);
      console.log(path);
    }
  }
}
