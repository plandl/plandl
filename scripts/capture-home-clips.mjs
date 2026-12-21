// Records the short looping clips on the plandl.org front page (docs/content/_index.md, "From text to a house") from the
// real site, and encodes each as an H.264 MP4 and a WebP poster in docs/static/home/.
//
//   npm run site:serve                      # or any running copy of the site
//   npm run site:clips -- [--base http://localhost:1313] [--only write,check] [--keep]
//
// It drives the system Google Chrome headless over the DevTools protocol (Node's own WebSocket, no dependencies; WebGL
// works) and needs ffmpeg with libx264 and cwebp on the PATH. Each clip is a list of frames with how long each shows:
// the playground clips are stepped one keystroke or one click at a time, and the camera, the walker and the Sun panel's
// clock through figure.plandlView.apply (modules/viewer/src/view-state.ts), so they come out the same on every run.
// Only the viewer's own flights (3D on, Top to Outside, walking in) are recorded as they play, by a screenshot loop at
// about 16 to 20 frames a second. --keep leaves the frames in the temp folder.

import { execFileSync, spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const at = args.indexOf(`--${name}`);
  return at >= 0 ? args[at + 1] : fallback;
};
const BASE = option("base", "http://localhost:1313").replace(/\/$/, "");
const ONLY = option("only", "")?.split(",").filter(Boolean);
const KEEP = args.includes("--keep");
const OUT = "docs/static/home";
const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

// Every clip is laid out on a 720 x 450 CSS-pixel page at 4/3 scale: 960 x 600 frames, shown about 600px wide on the
// page, so the editor's text in them reads at about its real size.
const WIDTH = 720;
const HEIGHT = 450;
const SCALE = 4 / 3;
const FPS = 30;
const FRAME = 1 / FPS;

// ---------- A small DevTools driver ----------

async function launch(port) {
  const profile = mkdtempSync(join(tmpdir(), "plandl-clips-chrome-"));
  const chrome = spawn(CHROME, [
    "--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, "--no-first-run",
    "--enable-gpu", "--ignore-gpu-blocklist", "--enable-webgl", "--hide-scrollbars", `--window-size=${WIDTH},${HEIGHT}`, "about:blank",
  ], { stdio: "ignore" });
  let targets = [];
  for (let i = 0; i < 50 && !targets.some((t) => t.type === "page"); i++) {
    try {
      targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
    } catch {
      await sleep(200);
    }
  }
  const target = targets.find((t) => t.type === "page");
  if (!target) throw new Error(`Chrome did not start at ${CHROME}`);
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve) => ws.addEventListener("open", resolve, { once: true }));
  let id = 0;
  const pending = new Map();
  const listeners = new Set();
  ws.addEventListener("message", (event) => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      const { resolve, reject } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) reject(new Error(JSON.stringify(message.error)));
      else resolve(message.result);
    } else if (message.method) for (const listener of listeners) listener(message);
  });
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const n = ++id;
    pending.set(n, { resolve, reject });
    ws.send(JSON.stringify({ id: n, method, params }));
  });
  listeners.add((m) => {
    if (m.method === "Runtime.exceptionThrown") console.error("page:", m.params.exceptionDetails.exception?.description);
  });
  await send("Runtime.enable");
  await send("Page.enable");
  await send("Emulation.setDeviceMetricsOverride", { width: WIDTH, height: HEIGHT, deviceScaleFactor: SCALE, mobile: false });
  await send("Emulation.setFocusEmulationEnabled", { enabled: true });
  const page = {
    send,
    async goto(url) {
      const loaded = new Promise((resolve) => {
        const listener = (m) => {
          if (m.method !== "Page.loadEventFired") return;
          listeners.delete(listener);
          resolve();
        };
        listeners.add(listener);
      });
      await send("Page.navigate", { url });
      await loaded;
    },
    async eval(expression) {
      const result = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
      if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? JSON.stringify(result.exceptionDetails));
      return result.result.value;
    },
    async screenshot(format = "png") {
      const { data } = await send("Page.captureScreenshot", format === "png" ? { format } : { format, quality: 92 });
      return Buffer.from(data, "base64");
    },
    mouse(type, x, y, buttons = 0) {
      return send("Input.dispatchMouseEvent", { type, x, y, button: type === "mouseMoved" && !buttons ? "none" : "left", buttons, clickCount: type === "mouseMoved" ? 0 : 1 });
    },
    async close() {
      ws.close();
      const exited = new Promise((resolve) => chrome.once("exit", resolve));
      chrome.kill();
      await exited;
      rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    },
  };
  return page;
}

// ---------- Frames, and how long each shows ----------

class Recording {
  constructor(page, dir) {
    this.page = page;
    this.dir = dir;
    this.frames = [];
  }
  /** One screenshot, shown for `seconds`. */
  async shot(seconds = FRAME, format = "png") {
    const file = join(this.dir, `f${String(this.frames.length).padStart(5, "0")}.${format === "png" ? "png" : "jpg"}`);
    writeFileSync(file, await this.page.screenshot(format));
    this.frames.push({ file, seconds });
  }
  /** The last frame stays up `seconds` longer. */
  hold(seconds) {
    this.frames.at(-1).seconds += seconds;
  }
  /** Screenshots as fast as they come while `action` runs and `tail` ms after, each shown until the next was taken. */
  async live(action, tail = 0) {
    let running = true;
    const taken = [];
    const loop = (async () => {
      while (running) {
        const time = performance.now() / 1000;
        const data = await this.page.screenshot("jpeg");
        taken.push({ time, data });
      }
    })();
    await action();
    if (tail) await sleep(tail);
    running = false;
    await loop;
    taken.forEach(({ time, data }, i) => {
      const file = join(this.dir, `f${String(this.frames.length).padStart(5, "0")}.jpg`);
      writeFileSync(file, data);
      this.frames.push({ file, seconds: i + 1 < taken.length ? taken[i + 1].time - time : FRAME });
    });
    return taken.length;
  }
}

// ---------- The page laid out for a clip ----------

/** Shows only `selector`, filling the page, with `css` after. */
const isolate = (selector, css = "") => `(() => {
  const style = document.createElement("style");
  style.textContent = \`
    html, body { overflow: hidden !important; background: var(--color-paper) !important; }
    body * { visibility: hidden; }
    ${selector}, ${selector} * { visibility: visible; }
    :has(${selector}) { clip-path: none !important; transform: none !important; filter: none !important; contain: none !important; }
    ${selector} { position: fixed !important; inset: 0 !important; z-index: 99999 !important; margin: 0 !important; }
    ${css}
  \`;
  document.head.append(style);
  document.documentElement.classList.remove("dark");
})()`;

// The playground: the editor on the left, the drawing on the right, no controls.
const PLAYGROUND_CSS = `
  .plandl-playground { display: grid !important; grid-template-columns: 404px minmax(0, 1fr) !important; gap: 14px !important;
    padding: 14px !important; background: var(--color-paper) !important; align-items: stretch; box-sizing: border-box;
    height: ${HEIGHT}px !important; overflow: hidden !important; }
  .plandl-editor label { padding: 6px 12px !important; font-size: 12px !important; }
  .plandl-editor-frame { height: auto !important; min-height: 0 !important; flex: 1 !important; resize: none !important; outline: none !important;
    overflow: hidden !important; }
  .plandl-editor-frame > :is(#plandl-editor, .plandl-editor-highlight) { font-size: 10px !important; line-height: 1.5 !important; padding: 10px 12px !important; }
  .plandl-preview { align-content: center !important; gap: 8px; }
  .plandl-preview .plandl-controls, .plandl-preview .plandl-over { display: none !important; }
  #plandl-status { margin: 0 !important; font-size: 12px !important; }
  #plandl-diagnostics { margin: 0 !important; padding: 0 !important; font-size: 11px !important; line-height: 1.45 !important; }
`;

// A plan viewer figure filling the page: the drawing or the model, with nothing over it.
const VIEW_CSS = `
  .plandl-view { position: fixed !important; inset: 0 !important; background: var(--color-plate) !important; }
  .plandl-view-canvas { position: fixed !important; inset: 0 !important; max-height: none !important; aspect-ratio: auto !important;
    border: 0 !important; border-radius: 0 !important; box-shadow: none !important; }
  .plandl-view-canvas > :is(.plandl-drawing, .plandl-3d) { position: absolute !important; inset: 0 !important; width: auto !important; height: auto !important; }
  .plandl-view-canvas > .plandl-drawing { display: grid !important; place-items: center; padding: 10px; }
  .plandl-view-canvas > .plandl-drawing[hidden] { display: none !important; }
  .plandl-drawing > svg:not(.plandl-walk-figure) { max-width: 100% !important; max-height: 430px !important; width: auto !important; height: 430px !important; }
  .plandl-controls, .plandl-over, .plandl-3d-status, .plandl-sun-panel { display: none !important; }
  :focus, :focus-visible { outline: none !important; }
`;

// The plan the playground clips write, check and turn, as plandl formats it.
const PLAN = `{
  "version":"1.0",
  "plan:Flat":{
    "grid":{"lines_x":[4500,8000],"lines_y":[5500]},
    "room:Living":{
      "type":"living",
      "x":[0,1],
      "y":[0,1],
      "window":{"wall":"top","offset":1200,"width":1800},
      "sofa":{"wall":"left","offset":1000,"width":2200},
      "door":{"wall":"bottom","offset":600,"width":900}
    },
    "room:Bedroom":{
      "type":"bedroom",
      "x":[1,2],
      "y":[0,1],
      "window":{"wall":"right","offset":1800,"width":1500},
      "bed":{"wall":"top","offset":900,"width":1600},
      "wardrobe":{"wall":"bottom","offset":1300,"width":1600},
      "door":{"wall":"left","offset":3600,"width":800}
    }
  }
}`;
const LINES = PLAN.split("\n");

/**
 * What the editor shows with `typed` written so far, as an editor that closes brackets shows it: every bracket still open
 * closed on a line of its own below, and a finished line's comma left for the next one.
 */
function shown(typed) {
  const text = /,\s*$/.test(typed) ? typed.replace(/,\s*$/, "") : typed;
  const open = [];
  let inString = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inString) {
      if (c === "\\") i++;
      else if (c === '"') inString = false;
    } else if (c === '"') inString = true;
    else if (c === "{" || c === "[") open.push(c === "{" ? "}" : "]");
    else if (c === "}" || c === "]") open.pop();
  }
  const closers = open.reverse().map((close, index) => `\n${"  ".repeat(open.length - 1 - index)}${close}`).join("");
  return { text: text + closers, caret: text.length };
}

/** Puts `text` in the playground's editor as if typed, with the caret at `caret` (default: the end). */
const setSource = (page, text, caret) => page.eval(`(async () => {
  const editor = document.querySelector("#plandl-editor");
  editor.value = ${JSON.stringify(text)};
  editor.focus();
  const at = ${caret === undefined ? "editor.value.length" : caret};
  editor.setSelectionRange(at, at);
  editor.dispatchEvent(new Event("input", { bubbles: true }));
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
})()`);

/** Waits until viewer.js has drawn the figure's plan (it shows the build-time image until then). */
const viewReady = (page) => page.eval(`(async () => {
  for (let i = 0; i < 100; i++) {
    const figure = document.querySelector(".plandl-view");
    if (figure?.plandlView && figure.querySelector(".plandl-view-canvas > .plandl-drawing > svg")) return true;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error("the plan viewer did not start");
})()`);

/** Waits until the 3D model is loaded and its camera has stood still for half a second. */
const cameraSettled = (page) => page.eval(`(async () => {
  let last = "", still = 0;
  for (let i = 0; i < 200; i++) {
    const camera = document.querySelector(".plandl-view").plandlView.state().camera;
    const now = camera ? JSON.stringify(camera) : "";
    still = now && now === last ? still + 1 : 0;
    if (still >= 5) return true;
    last = now;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error("the 3D model did not load, or its camera kept moving");
})()`);

/**
 * Once Outside's flight has landed, stops the flyover the viewer then starts round the house, as a key press does, so the
 * clip turns the camera itself. The flyover sets off slowly enough that the moment before shows no movement.
 */
async function stopFlyover(page) {
  await sleep(900);
  await page.eval(`document.querySelector(".plandl-view .plandl-3d canvas").dispatchEvent(new KeyboardEvent("keydown", { key: "Shift" }))`);
}

async function openView(page, path, css = "") {
  await page.goto(`${BASE}${path}`);
  await page.eval(`document.fonts.ready.then(() => true)`);
  await page.eval(isolate(".plandl-view", VIEW_CSS + css));
  await viewReady(page);
  await sleep(600);
}

/** Loads the 3D model, then shows the drawing again, so a clip has the flight into the model and not the wait for it. */
async function loadModel(page) {
  const view = `document.querySelector(".plandl-view").plandlView`;
  await page.eval(`${view}.apply({ mode: "3d" })`);
  await cameraSettled(page);
  await page.eval(`${view}.apply({ mode: "2d" })`);
  await sleep(800);
}

async function openPlayground(page, css = "") {
  await page.goto(`${BASE}/`);
  await page.eval(`document.fonts.ready.then(() => true)`);
  await page.eval(isolate(".plandl-playground", PLAYGROUND_CSS + css));
  await page.eval(`document.querySelector(".plandl-playground").scrollIntoView()`);
  await sleep(500);
}

// ---------- The clips ----------

const clips = {
  /** Text to plan: the source typed a line at a time, the drawing following it. */
  async write(rec, page) {
    await openPlayground(page, "#plandl-status, #plandl-diagnostics { display: none !important; }");
    // No issue marks: a plan half typed has warnings, and this clip has no list to say what its numbers mean.
    await page.eval(`(() => { const box = document.querySelector(".plandl-preview .plandl-issues-toggle"); if (box.checked) box.click(); })()`);
    let typed = `${LINES[0]}\n`;
    const show = (text) => setSource(page, shown(text).text, shown(text).caret);
    await show(typed);
    // Until the grid is complete the source has errors and the playground keeps the last valid plan: start blank.
    await page.eval(`document.querySelector("#plandl-preview .plandl-drawing, #plandl-preview").querySelector("svg")?.remove()`);
    await rec.shot(0.6);
    for (const line of LINES.slice(1)) {
      // A line that only closes a bracket is already there: the editor closed it when it was opened.
      if (/^\s*[}\]],?$/.test(line)) {
        typed += `${line}\n`;
        continue;
      }
      const indent = line.length - line.trimStart().length;
      for (let n = indent + 3; n <= line.length; n += 3) {
        await show(typed + line.slice(0, n));
        await rec.shot();
      }
      if ((line.length - indent) % 3) {
        await show(typed + line);
        await rec.shot();
      }
      typed += `${line}\n`;
      rec.hold(0.3);
    }
    rec.hold(2.2);
    return { poster: "last" };
  },

  /** The checker: a sofa in the way of the front door, the warning with its numbers, the fix, and no warnings. */
  async check(rec, page) {
    await openPlayground(page, `
      .plandl-preview { align-content: start !important; padding-top: 4px; }
      #plandl-preview svg { max-height: 268px; }
      #plandl-diagnostics { font-size: 10.5px !important; }
    `);
    await page.eval(`(() => { const box = document.querySelector(".plandl-preview .plandl-clearance-toggle"); if (!box.checked) box.click(); })()`);
    const [wrong, right] = ["200", "1000"];
    const at = PLAN.indexOf(`"offset":${right}`, PLAN.indexOf('"sofa":{')) + '"offset":'.length;
    const source = `${PLAN.slice(0, at)}${wrong}${PLAN.slice(at + right.length)}`;
    await setSource(page, source, at + wrong.length);
    await rec.shot(3.2);
    // Select the number, then type the new one over it.
    await page.eval(`document.querySelector("#plandl-editor").setSelectionRange(${at}, ${at + wrong.length})`);
    await rec.shot(0.6);
    const after = (digits) => source.slice(0, at) + digits + source.slice(at + wrong.length);
    for (const digits of [...right].map((_, n) => right.slice(0, n + 1))) {
      await setSource(page, after(digits), at + digits.length);
      await rec.shot(0.12);
    }
    rec.hold(2.6);
    return { poster: 0 };
  },

  /** Rotate and Mirror rewrite the source, so a "wall":"top" is always the one drawn at the top. */
  async turn(rec, page) {
    // Turned, a door keeps its hinge: "hinge" makes its line longer, so the editor's text is a little smaller here.
    await openPlayground(page, `#plandl-status, #plandl-diagnostics { display: none !important; }
      .plandl-playground { grid-template-columns: 420px minmax(0, 1fr) !important; }
      .plandl-editor-frame > :is(#plandl-editor, .plandl-editor-highlight) { font-size: 9px !important; }`);
    await setSource(page, PLAN);
    await page.eval(`document.querySelector("#plandl-editor").blur()`);
    await rec.shot(1.2);
    for (const button of ["rotate", "rotate", "rotate", "rotate", "mirror"]) {
      await page.eval(`(async () => { document.querySelector(".plandl-preview .plandl-${button}").click(); document.querySelector("#plandl-editor").blur(); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); })()`);
      await rec.shot(1.0);
    }
    return { poster: 1 };
  },

  /** The drawing becomes the model: 3D, from above, then Outside, then round the house. */
  async model(rec, page) {
    await openView(page, "/examples/three-bedroom-house/");
    await loadModel(page);
    await rec.shot(1.2, "jpeg");
    await rec.live(async () => {
      await page.eval(`document.querySelector(".plandl-view .plandl-mode-3d").click()`);
      await sleep(1600);
      await page.eval(`document.querySelector(".plandl-view .plandl-mode-outside").click()`);
      await stopFlyover(page);
      await cameraSettled(page);
    });
    await orbit(rec, page, { degrees: 70, seconds: 4, zoom: 0.72, lift: -0.25 });
    rec.hold(0.6);
    return { poster: "last" };
  },

  /** Walking in from the drawing: Walk, then press on a floor, drag to look, let go and fly in. */
  async walk(rec, page) {
    await openView(page, "/examples/three-bedroom-house/");
    await loadModel(page);
    // Below the living room's name, on its floor, turning to look up the drawing, out to the terrace.
    const [x, y] = await page.eval(`(() => {
      const label = [...document.querySelectorAll(".plandl-drawing > svg text")].find((t) => t.textContent.trim() === "Living room");
      const r = label.getBoundingClientRect();
      return [r.left + r.width / 2, r.bottom + 34];
    })()`);
    await page.eval(`document.querySelector(".plandl-view .plandl-mode-walk").click()`);
    // The press and the drag a frame at a time; then, from letting go, the flight in as it plays.
    await page.mouse("mouseMoved", x, y);
    await rec.shot(0.8, "jpeg");
    await page.mouse("mousePressed", x, y, 1);
    await sleep(100);
    await rec.shot(0.5, "jpeg");
    for (let i = 1; i <= 24; i++) {
      const a = Math.PI * (1 - 0.5 * (i / 24));
      const r = 44 * Math.min(1, i / 6);
      await page.mouse("mouseMoved", x + r * Math.cos(a), y - r * Math.sin(a), 1);
      await sleep(20);
      await rec.shot(FRAME * 1.2, "jpeg");
    }
    rec.hold(0.4);
    await rec.live(async () => {
      await page.mouse("mouseReleased", x, y - 44, 0);
      await sleep(2600);
    });
    // Then a few steps towards the terrace doors, turning a little to the dining table.
    const view = `document.querySelector(".plandl-view").plandlView`;
    const start = (await page.eval(`${view}.state()`)).walk;
    const n = Math.round(3 * FPS);
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      const e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
      await page.eval(`${view}.apply({ walk: ${JSON.stringify({ ...start, y: Math.round(start.y + 1500 * e), heading: start.heading - 28 * e })} })`);
      await sleep(20);
      await rec.shot(FRAME, "jpeg");
    }
    rec.hold(1.2);
    return { poster: "last" };
  },

  /** The Sun from morning to night: sunlight sweeps the floors, then the lamps come on. */
  async sun(rec, page) {
    await openView(page, "/examples/three-bedroom-house/");
    const view = `document.querySelector(".plandl-view").plandlView`;
    const sun = { latitude: 51.5, longitude: -0.13, dayOfYear: 172, north: 0 };
    await page.eval(`${view}.apply({ mode: "3d", look: "outside", sun: ${JSON.stringify({ ...sun, minutes: 360 })} })`);
    await sleep(2500);
    // From behind the house, over the terrace (plan millimetres, +Y up the drawing): the glazed doors light up at dusk.
    const camera = { position: { x: 11500, y: 31500, z: 12500 }, target: { x: 5600, y: 10000, z: 1500 }, fov: 40 };
    await page.eval(`${view}.apply({ camera: ${JSON.stringify(camera)} })`);
    await sleep(2500);
    for (let minutes = 360; minutes <= 1266; minutes += 6) {
      await page.eval(`${view}.apply({ sun: ${JSON.stringify({ ...sun, minutes })} })`);
      await sleep(50);
      await rec.shot(minutes === 360 ? 0.5 : minutes >= 1206 ? FRAME * 2 : FRAME, "jpeg");
    }
    rec.hold(1.0);
    return { poster: 70 };
  },
};

/** The camera turned `degrees` round its target (anticlockwise seen from above), `zoom` times as far, `lift` of its height raised. */
function turned(camera, degrees, zoom = 1, lift = 0) {
  const { position: p, target: t } = camera;
  const a = (degrees * Math.PI) / 180;
  const dx = p.x - t.x, dy = p.y - t.y, dz = p.z - t.z;
  return {
    ...camera,
    position: {
      x: Math.round(t.x + zoom * (dx * Math.cos(a) - dy * Math.sin(a))),
      y: Math.round(t.y + zoom * (dx * Math.sin(a) + dy * Math.cos(a))),
      z: Math.round(t.z + zoom * dz * (1 + lift)),
    },
  };
}

/** Turns the camera round the model a frame at a time, easing in and out, from where it stands. */
async function orbit(rec, page, { degrees, seconds, zoom = 1, lift = 0 }) {
  const view = `document.querySelector(".plandl-view").plandlView`;
  const start = await page.eval(`${view}.state().camera`);
  const n = Math.round(seconds * FPS);
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    const e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
    await page.eval(`${view}.apply({ camera: ${JSON.stringify(turned(start, degrees * e, 1 + (zoom - 1) * e, lift * e))} })`);
    await sleep(20);
    await rec.shot(FRAME, "jpeg");
  }
}

// ---------- Encoding ----------

function encode(name, frames, poster) {
  const list = join(frames.dir, "frames.txt");
  const lines = frames.list.flatMap(({ file, seconds }) => [`file '${file}'`, `duration ${seconds.toFixed(4)}`]);
  lines.push(`file '${frames.list.at(-1).file}'`);
  writeFileSync(list, `${lines.join("\n")}\n`);
  const mp4 = join(OUT, `${name}.mp4`);
  execFileSync("ffmpeg", [
    "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", list,
    "-vf", `fps=${FPS},scale=960:600:flags=lanczos,format=yuv420p`,
    "-c:v", "libx264", "-preset", "veryslow", "-crf", "27", "-tune", name === "write" || name === "check" || name === "turn" ? "animation" : "film",
    "-profile:v", "high", "-movflags", "+faststart", "-an", mp4,
  ]);
  const index = poster === "last" ? frames.list.length - 1 : poster;
  const still = join(frames.dir, "poster.png");
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", frames.list[index].file, "-vf", "scale=960:600:flags=lanczos", still]);
  const webp = join(OUT, `${name}.webp`);
  execFileSync("cwebp", ["-quiet", "-q", "78", "-m", "6", still, "-o", webp]);
  const seconds = frames.list.reduce((sum, f) => sum + f.seconds, 0);
  console.log(`${mp4}: ${(statSync(mp4).size / 1024).toFixed(0)} KB, ${seconds.toFixed(1)} s; ${webp}: ${(statSync(webp).size / 1024).toFixed(0)} KB`);
}

mkdirSync(OUT, { recursive: true });
for (const [name, record] of Object.entries(clips)) {
  if (ONLY.length && !ONLY.includes(name)) continue;
  const dir = mkdtempSync(join(tmpdir(), `plandl-clip-${name}-`));
  const page = await launch(9400 + Math.floor(Math.random() * 400));
  try {
    const rec = new Recording(page, dir);
    const { poster } = await record(rec, page);
    encode(name, { dir, list: rec.frames }, poster);
  } finally {
    await page.close();
    if (KEEP) console.log(`frames kept in ${dir}`);
    else rmSync(dir, { recursive: true, force: true });
  }
}
