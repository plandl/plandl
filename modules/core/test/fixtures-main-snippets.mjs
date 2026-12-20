// A plan round every example in the specification, for spec.test.mjs: each example is checked as it is printed, in
// the plan its names speak of. The key is the example's first line; the value takes the example's members (an object,
// or the whole plan for an example that is one) and returns the plan round it, or several plans.

const plan = (building) => ({ version: "1.0", "building:House": building });
const grid = (x, y) => ({ grid: { lines_x: x, lines_y: y } });
/** A building with the members added to one of its rooms (or terraces). */
const into = (building, key, members) => ({ ...building, [key]: { ...building[key], ...members } });
const door = (wall, offset, width, extra = {}) => ({ wall, offset, width, ...extra });

const kitchen = { ...grid(["5m"], ["5m"]), "room:Kitchen": { x: [0, 1], y: [0, 1], "door:1": door("bottom", "200mm", "900mm") } };
const sauna = (last) => ({
  ...grid(["1m", "2m", last], ["2m", "4.8m"]),
  "room:Washroom": { x: [0, 2], y: [1, 2], "shower:1": { wall: "top", offset: "0mm", width: "900mm" } },
  "room:Store": { x: [0, 1], y: [0, 1] },
  "room:Lobby": { x: [1, 3], y: [0, 1], "door:1": door("bottom", "1.5m", "900mm") },
  "door:Lobby-Store": { between: ["Lobby", "Store"], width: "800mm" },
  "door:Store-Washroom": { between: ["Store", "Washroom"], width: "800mm" }
});
const bidets = {
  ...grid(["3.5m", "6.5m"], ["3m"]),
  "room:Bath": { x: [0, 1], y: [0, 1], "door:1": door("bottom", "200mm", "800mm", { opening: "outward" }) },
  "room:Ensuite": { x: [1, 2], y: [0, 1], "door:1": door("bottom", "1.5m", "800mm", { opening: "outward" }) }
};
const bathroomAndHall = {
  ...grid(["3m", "6m"], ["3m"]),
  "room:Bathroom": { x: [0, 1], y: [0, 1] },
  "room:Hall": { x: [1, 2], y: [0, 1], "door:1": door("bottom", "200mm", "900mm") },
  "door:Hall-Bathroom": { between: ["Hall", "Bathroom"], width: "800mm", at: "end" }
};
const room = (name, x, y, extra = {}) => ({ ...grid([x], [y]), [`room:${name}`]: { x: [0, 1], y: [0, 1], ...extra } });

export const MAIN_SNIPPETS = {
  '{"version":"1.0","building:House":{"grid":{"lines_x":["7m"],"lines_y":["4m"]},"room:Living":{"x":[0,1],"y":[0,1]}}}': (whole) => ({
    ...whole,
    "building:House": into(whole["building:House"], "room:Living", { "door:1": door("bottom", "300mm", "900mm"), "window:1": door("top", "2m", "3m") })
  }),
  '"grid":{"lines_x":["4m","7m"],"lines_y":["3m","6m"]},': (members) => plan({
    ...members,
    "room:Living": { type: "living", x: [0, 1], y: [0, 2], "window:1": door("left", "1m", "2m") },
    "room:Hall": { x: [1, 2], y: [1, 2], "door:1": door("top", "300mm", "900mm") },
    "door:Hall-Living": { between: ["Hall", "Living"], width: "800mm" },
    "door:Hall-Pantry": { between: ["Hall", "Pantry"], width: "800mm" },
    "door:Hall-Closet": { between: ["Hall", "Closet"], width: "800mm" }
  }),
  '"room:MainBedroom":{"label":"Main bedroom","type":"bedroom","x":[0,2],"y":[0,1]},': (members) => {
    const building = {
      ...grid(["2m", "4m"], ["3.5m", "5m"]),
      "room:Hall": { x: [0, 1], y: [1, 2], "door:1": door("top", "300mm", "900mm") },
      "room:Store": { x: [1, 2], y: [1, 2] },
      ...members,
      "door:Store-Hall": { between: ["Store", "Hall"], width: "800mm" }
    };
    return plan(into(building, "room:MainBedroom", { "window:1": door("bottom", "1m", "1.8m"), "bed:1": door("right", "700mm", "1.6m") }));
  },
  '"grid":{"lines_x":["3m","5m"],"lines_y":["3m","4.5m"]},': (members) => plan({
    ...members,
    "room:Living": { ...members["room:Living"], "window:1": door("bottom", "1m", "2m") },
    "room:Hall": { x: [0, 1], y: [1, 2], "door:1": door("top", "300mm", "900mm"), "door:2": door("bottom", "1.5m", "800mm", { opening: "outward" }) }
  }),
  '"room:Bedroom":{"x":[0,1],"y":[0,1],"merge":["BedNook"]},': (members) => plan({
    ...grid(["3m", "5m"], ["3m", "6m"]),
    ...members,
    "room:Living": { ...members["room:Living"], "door:1": door("top", "300mm", "900mm") },
    "door:Living-Bedroom": { between: ["Living", "Bedroom"], side: "diagonal", width: "800mm" }
  }),
  '"room:Sauna":{': (members) => plan({ ...sauna("4.1m"), ...members }),
  '"grid":{"lines_x":["4m","8m"],"lines_y":["3m","6m"]},': (members) => plan(into(members, "room:Living", { "door:1": door("bottom", "300mm", "900mm"), "window:1": door("top", "1m", "3m") })),
  '"door:Hall-Pantry":{"between":["Hall","Pantry"],"width":"800mm","type":"pocket","slide":"end"},': (members) => plan({
    ...grid(["2.5m", "7m"], ["2m", "5.5m"]),
    "room:Hall": { x: [0, 1], y: [1, 2], "door:1": door("top", "300mm", "900mm") },
    "room:Pantry": { x: [0, 1], y: [0, 1] },
    "room:Living": { x: [1, 2], y: [0, 2] },
    ...members
  }),
  '"window:1":{"wall":"bottom","offset":"400mm","width":"2.4m","tall":"ceiling"},': (members) => plan(room("Hall", "4m", "3m", members)),
  '"table:1":{"wall":"top","offset":"1.2m","width":"1.2m","chairs":["front","start","end"]}': (members) => plan(into(kitchen, "room:Kitchen", members)),
  '"table:1":{"wall":"bottom","offset":"1.7m","width":"900mm","shape":"round","chairs":["front","start","end"]}': (members) => plan(room("Nook", "5m", "4m", { "door:1": door("top", "200mm", "900mm"), ...members })),
  '"sofa:1":{"wall":"top","offset":"1m","width":"2.2m"},': (members) => plan(room("Living", "5m", "4m", { "door:1": door("bottom", "200mm", "900mm"), ...members })),
  '"desk:1":{"wall":"top","offset":"3.2m","width":"1m","type":"vanity"}': (members) => plan(room("Bedroom", "5m", "4m", {
    type: "bedroom",
    "door:1": door("bottom", "200mm", "900mm"),
    "window:1": door("right", "1m", "1.5m"),
    "bed:1": door("top", "700mm", "1.6m"),
    ...members
  })),
  '"island:1":{"wall":"left","offset":"1.5m","padding":"1.6m","width":"1.8m","stools":"front"}': (members) => plan(into(kitchen, "room:Kitchen", { "cabinet:1": door("left", "1.5m", "1.8m"), ...members })),
  '"cabinet:1":{"wall":"top","offset":"0mm","width":"3.2m"},': (members) => plan(into(kitchen, "room:Kitchen", members)),
  // Two baths, each in a bathroom of its own.
  '"bathtub:1":{"wall":"top","offset":"0mm","width":"1.4m","quadrant":"start"},': (members) => Object.entries(members).map(([key, value]) => plan(room("Bath", "2.8m", "3m", { "door:1": door("bottom", "200mm", "800mm", { opening: "outward" }), [key]: value }))),
  '"toilet:1":{"wall":"top","offset":"175mm","width":"450mm","type":"squat"}': (members) => plan(room("WC", "900mm", "1.8m", { "door:1": door("bottom", "50mm", "700mm", { opening: "outward" }), ...members })),
  '"bidet:1":{"wall":"top","offset":"1.83m","width":"360mm"},': (members) => plan(into(bidets, "room:Bath", members)),
  '"bidet:2":{"wall":"left","offset":"1.2m","width":"360mm","type":"wall_hung","boxed":true}': (members) => plan(into(bidets, "room:Ensuite", members)),
  '"hooks:1":{"wall":"left","offset":"300mm","width":"1m"},': (members) => plan(room("Hall", "3m", "4m", { "door:1": door("top", "1.5m", "900mm", { opening: "outward" }), ...members })),
  '"cabinet:1":{"wall":"top","offset":"0mm","width":"1.2m"},': (members) => plan(into(kitchen, "room:Kitchen", members)),
  '"sink:1":{"wall":"left","offset":"200mm","width":"600mm","depth":"450mm"},': (members) => plan(into(bathroomAndHall, "room:Bathroom", members)),
  '"mirror:2":{"wall":"right","offset":"1.2m","width":"500mm","tall":true}': (members) => plan(into(bathroomAndHall, "room:Hall", members)),
  '"bench:1":{"wall":"right","offset":"0mm","width":"2m","tiers":3}': (members) => plan({
    ...sauna("4.6m"),
    "room:Sauna": { type: "sauna", x: [2, 3], y: [1, 2], "heater:1": { wall: "right", offset: "2.15m", padding: "100mm", width: "450mm" }, ...members },
    "door:Sauna-Washroom": { between: ["Sauna", "Washroom"], width: "700mm" }
  })
};

// The add-ons' examples need only check with no errors: a warning may be what the example shows.
const house = {
  ...grid(["3m", "6m"], ["3m"]),
  "room:Bedroom": { type: "bedroom", x: [0, 1], y: [0, 1], "window:1": door("left", "1m", "1.2m") },
  "room:Kitchen": { type: "kitchen", x: [1, 2], y: [0, 1], "door:1": door("bottom", "1m", "900mm") },
  "door:Kitchen-Bedroom": { between: ["Kitchen", "Bedroom"], width: "800mm" }
};
const terraces = {
  ...grid(["3m", "6m"], ["3m", "5m"]),
  "room:Bedroom": { type: "bedroom", x: [0, 1], y: [0, 1] },
  "room:Kitchen": { type: "kitchen", x: [1, 2], y: [0, 1] },
  "terrace:Terrace": { x: [0, 1], y: [1, 2] },
  "terrace:Porch": { x: [1, 2], y: [1, 2] },
  "door:Kitchen-Bedroom": { between: ["Kitchen", "Bedroom"], width: "800mm" },
  "door:Kitchen-Porch": { between: ["Kitchen", "Porch"], width: "900mm" },
  "door:Bedroom-Terrace": { between: ["Bedroom", "Terrace"], width: "900mm" }
};
const pavilion = {
  ...grid(["3m", "6m", "8m", "11m"], ["3m", "6m", "8m"]),
  "room:Living": { type: "living", x: [0, 2], y: [0, 2], "door:1": door("left", "1m", "900mm") },
  "door:Living-Veranda": { between: ["Living", "Veranda"], width: "900mm" }
};
const living = room("Living", "5m", "4m", { type: "living", "door:1": door("bottom", "200mm", "900mm") });
const garage = room("Garage", "3.5m", "6m", { type: "garage" });
const garageDoor = { "door:outside-Garage": { between: ["outside", "Garage"], side: "bottom", width: "2500mm", at: "center", type: "sectional" } };
const plot = (members, more = {}) => ({
  version: "1.0",
  "plot:Lot": {
    points: [["0m", "0m"], ["24m", "0m"], ["24m", "24m"], ["0m", "24m"]],
    "fence:1": { edge: 1, type: "open", beyond: "road" },
    "gate:Gate": { edge: 1, offset: "2m", width: "3m" },
    "spot:House": { building: "House", at: ["8m", "6m"] },
    ...members
  },
  "building:House": house,
  ...more
});
const HASH = "CEE1omWfpnsVKFmYGsKWcSKJYc8xndmnLHWjvrY8L31W";

export const ADDON_SNIPPETS = {
  '"storey:Basement":{': (members) => plan({
    ...grid(["3m", "6m"], ["3m"]),
    ...members,
    "storey:Ground": {
      ...members["storey:Ground"],
      "room:Living": { type: "living", x: [0, 1], y: [0, 1], "door:1": door("bottom", "1m", "900mm") },
      "opening:Living-Stair": { between: ["Living", "Stair"], width: "900mm" }
    }
  }),
  '"roof:1":{}': (members) => plan({ ...house, ...members }),
  '"roof:1":{"type":"gable"}': (members) => plan({ ...house, ...members }),
  '"roof:1":{"type":"shed","pitch":12,"down":"top"}': (members) => plan({ ...house, ...members }),
  '"roof:1":{"type":"flat"}': (members) => plan({ ...house, ...members }),
  '"roof:1":{"type":"gable","pitch":40,"gables":["Bedroom.left","Kitchen.right"]}': (members) => plan({ ...house, ...members }),
  '"roof:1":{"covers":["Terrace"]}': (members) => plan({ ...terraces, ...members }),
  '"roof:1":{"type":"gable","pitch":30,"covers":["Terrace","Porch"]}': (members) => plan({ ...terraces, ...members }),
  '"terrace:Veranda":{"x":[1,3],"y":[2,3]},': (members) => plan({ ...pavilion, ...members }),
  '"bearing:1":{"y":[0]},': (members) => plan({ ...pavilion, "terrace:Pavilion": { x: [3, 4], y: [0, 1] }, "terrace:Veranda": { x: [1, 3], y: [2, 3] }, ...members }),
  '"fireplace:1":{"wall":"top","offset":"1.6m","width":"1.2m"}': (members) => plan(into(living, "room:Living", members)),
  '"fireplace:2":{"wall":"left","offset":"0mm","width":"900mm","corner":"start"}': (members) => plan(into(living, "room:Living", members)),
  '"fireplace:3":{"wall":"right","offset":"2m","width":"600mm","depth":"450mm","type":"freestanding"}': (members) => plan(into(living, "room:Living", members)),
  '"chimney:1":{"wall":"top","offset":"2m","width":"500mm"}': (members) => plan(into(living, "room:Living", members)),
  '"vent:1":{"wall":"top","offset":"0mm","width":"300mm"}': (members) => plan(into(kitchen, "room:Kitchen", members)),
  '"door:outside-Garage":{"between":["outside","Garage"],"side":"bottom","width":"2500mm","at":"center","type":"sectional"}': (members) => plan({ ...garage, ...members }),
  '"car:1":{"wall":"top","offset":"1m","padding":"700mm","width":"1800mm"}': (members) => plan({ ...into(garage, "room:Garage", members), ...garageDoor }),
  '"barbecue:1":{"wall":"bottom","offset":"1m","padding":"3m","width":"1.4m"}': (members) => plan({
    ...grid(["4m"], ["3m", "9m"]),
    "room:Living": { type: "living", x: [0, 1], y: [0, 1], "door:1": door("left", "1m", "900mm") },
    "terrace:Patio": { x: [0, 1], y: [1, 2], ...members },
    "door:Living-Patio": { between: ["Living", "Patio"], width: "900mm" }
  }),
  // The plot's building is written {...}: the house above stands in for it.
  "{": (whole) => ({ ...whole, "building:House": house }),
  '"spot:House":{"hash":"CEE1omWfpnsVKFmYGsKWcSKJYc8xndmnLHWjvrY8L31W","size":["10m","10m"],"at":["8m","6m"],"entrance":"bottom","surround":"1m"}': (members) => {
    const whole = plot(members);
    delete whole["building:House"];
    return whole;
  },
  '"spot:Sauna":{"hash":"...","size":["4m","3m"],"from":"House.bottom_right","at":["3m","0m"],"entrance":"left"}': (members) => plot({ "spot:Sauna": { ...members["spot:Sauna"], hash: HASH } }),
  '"carport:Cars":{"size":["3.5m","6m"],"at":["11m","3m"],"entrance":"bottom"},': (members) => plot({ ...members, "spot:House": { building: "House", at: ["2m", "10m"] } }),
  '"pool:Pool":{"size":["8m","4m"],"from":"House.top_left","at":["0m","3m"],"steps":"start"}': (members) => plot(members),
  '"group:Bedroom":{"label":"The bedroom"},': (members) => plan({
    ...grid(["4m", "6m"], ["4m"]),
    ...members,
    "room:Bedroom": { type: "bedroom", x: [0, 1], y: [0, 1], ...members["room:Bedroom"], "door:1": door("bottom", "2.5m", "900mm"), "window:1": door("top", "2.5m", "1.2m") }
  }),
  '"group:Parking":{"default":"Carport"},': (members) => plot(members, { "building:Garage": garage })
};

/**
 * The examples printed in a text: each run of lines indented four spaces that holds JSON members (or a whole plan),
 * and each plan or patch printed from the first column, as {"building:...":{...}}. Returns their texts unindented.
 */
export function snippetsOf(text) {
  const runs = [];
  let run;
  let depth = 0;
  let outdented = false;
  const count = (line) => {
    for (const char of line.replace(/"(?:[^"\\]|\\.)*"/g, "")) depth += char === "{" || char === "[" ? 1 : char === "}" || char === "]" ? -1 : 0;
  };
  for (const line of text.split("\n")) {
    if (run === undefined && /^\{"/.test(line)) {
      run = [line];
      runs.push(run);
      outdented = true;
    } else if (run === undefined && /^ {4}["{]/.test(line)) {
      run = [line];
      runs.push(run);
      outdented = false;
    } else if (run !== undefined && (outdented || ((depth > 0 || run.at(-1).endsWith(",")) && /^ {4,}\S/.test(line)))) {
      run.push(line);
    } else {
      run = undefined;
      depth = 0;
      continue;
    }
    count(line);
    if (depth === 0 && !line.endsWith(",")) run = undefined;
  }
  return runs.map((lines) => (/^\{"/.test(lines[0]) ? lines.join("\n") : lines.map((line) => line.slice(4)).join("\n")));
}

/** A snippet's members as an object: a whole plan or patch as it is, members wrapped in braces. */
export function membersOf(snippet) {
  const json = snippet.replace(/:\{\.\.\.\}/g, ":{}");
  return json.startsWith("{") ? JSON.parse(json) : JSON.parse(`{${json.replace(/,$/, "")}}`);
}
