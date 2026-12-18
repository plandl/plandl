#!/usr/bin/env node
import { runCli } from "./index.js";

// A reader that stops early, such as head, closes the pipe: that is the end of the output, not an error.
process.stdout.on("error", (error: NodeJS.ErrnoException) => {
  if (error.code !== "EPIPE") throw error;
  process.exit(process.exitCode ?? 0);
});
process.exitCode = await runCli(process.argv.slice(2));
