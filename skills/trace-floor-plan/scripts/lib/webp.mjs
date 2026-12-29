// npx -y -p sharp node webp.mjs <from> <to.png>: converts with the npm package sharp, from the folder npx put on the PATH.
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { delimiter, dirname, join } from "node:path";

const folder = process.env.PATH.split(delimiter).map((entry) => dirname(entry)).find((entry) => existsSync(join(entry, "sharp/package.json")));
await createRequire(join(folder, "x.js"))("sharp")(process.argv[2]).png().toFile(process.argv[3]);
