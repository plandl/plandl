// A plan round every example in the specification, for spec.test.mjs: each example is checked as it is printed, in
// the plan its names speak of. The key is the example's first line; the value takes the example's members (an object,
// or the whole plan for an example that is one) and returns the plan round it, or several plans.

const plan = (members) => ({ version: "1.0", "plan:House": members });
const grid = (x, y) => ({ grid: { lines_x: x, lines_y: y } });
/** A plan with the members added to one of its rooms (or terraces). */
const into = (plan, key, members) => ({ ...plan, [key]: { ...plan[key], ...members } });
const door = (wall, offset, width, extra = {}) => ({ wall, offset, width, ...extra });

const kitchen = { ...grid([5000], [5000]), "room:Kitchen": { x: [0, 1], y: [0, 1], "door:1": door("bottom", 200, 900) } };
const sauna = (last) => ({
  ...grid([1000, 2000, last], [2000, 4800]),
  "room:Washroom": { x: [0, 2], y: [1, 2], "shower:1": { wall: "top", offset: 0, width: 900 } },
  "room:Store": { x: [0, 1], y: [0, 1] },
  "room:Lobby": { x: [1, 3], y: [0, 1], "door:1": door("bottom", 1500, 900) },
  "door:Lobby-Store": { between: ["Lobby", "Store"], width: 800 },
  "door:Store-Washroom": { between: ["Store", "Washroom"], width: 800 }
});
const bidets = {
  ...grid([3500, 6500], [3000]),
  "room:Bath": { x: [0, 1], y: [0, 1], "door:1": door("bottom", 200, 800, { opening: "outward" }) },
  "room:Ensuite": { x: [1, 2], y: [0, 1], "door:1": door("bottom", 1500, 800, { opening: "outward" }) }
};
const bathroomAndHall = {
  ...grid([3000, 6000], [3000]),
  "room:Bathroom": { x: [0, 1], y: [0, 1] },
  "room:Hall": { x: [1, 2], y: [0, 1], "door:1": door("bottom", 200, 900) },
  "door:Hall-Bathroom": { between: ["Hall", "Bathroom"], width: 800, at: "end" }
};
const room = (name, x, y, extra = {}) => ({ ...grid([x], [y]), [`room:${name}`]: { x: [0, 1], y: [0, 1], ...extra } });

export const MAIN_SNIPPETS = {
  '{"version":"1.0","plan:House":{"grid":{"lines_x":[7000],"lines_y":[4000]},"room:Living":{"x":[0,1],"y":[0,1]}}}': (whole) => ({
    ...whole,
    "plan:House": into(whole["plan:House"], "room:Living", { "door:1": door("bottom", 300, 900), "window:1": door("top", 2000, 3000) })
  }),
  '"grid":{"lines_x":[4000,7000],"lines_y":[3000,6000]},': (members) => plan({
    ...members,
    "room:Living": { type: "living", x: [0, 1], y: [0, 2], "window:1": door("left", 1000, 2000) },
    "room:Hall": { x: [1, 2], y: [1, 2], "door:1": door("top", 300, 900) },
    "door:Hall-Living": { between: ["Hall", "Living"], width: 800 },
    "door:Hall-Pantry": { between: ["Hall", "Pantry"], width: 800 },
    "door:Hall-Closet": { between: ["Hall", "Closet"], width: 800 }
  }),
  '"room:MainBedroom":{"label":"Main bedroom","type":"bedroom","x":[0,2],"y":[0,1]},': (members) => {
    const building = {
      ...grid([2000, 4000], [3500, 5000]),
      "room:Hall": { x: [0, 1], y: [1, 2], "door:1": door("top", 300, 900) },
      "room:Store": { x: [1, 2], y: [1, 2] },
      ...members,
      "door:Store-Hall": { between: ["Store", "Hall"], width: 800 }
    };
    return plan(into(building, "room:MainBedroom", { "window:1": door("bottom", 1000, 1800), "bed:1": door("right", 700, 1600) }));
  },
  '"grid":{"lines_x":[3000,5000],"lines_y":[3000,4500]},': (members) => plan({
    ...members,
    "room:Living": { ...members["room:Living"], "window:1": door("bottom", 1000, 2000) },
    "room:Hall": { x: [0, 1], y: [1, 2], "door:1": door("top", 300, 900), "door:2": door("bottom", 1500, 800, { opening: "outward" }) }
  }),
  '"room:Bedroom":{"x":[0,1],"y":[0,1],"merge":["BedNook"]},': (members) => plan({
    ...grid([3000, 5000], [3000, 6000]),
    ...members,
    "room:Living": { ...members["room:Living"], "door:1": door("top", 300, 900) },
    "door:Living-Bedroom": { between: ["Living", "Bedroom"], side: "diagonal", width: 800 }
  }),
  '"room:Sauna":{': (members) => plan({ ...sauna(4100), ...members }),
  '"grid":{"lines_x":[4000,8000],"lines_y":[3000,6000]},': (members) => plan(into(members, "room:Living", { "door:1": door("bottom", 300, 900), "window:1": door("top", 1000, 3000) })),
  '"door:Hall-Pantry":{"between":["Hall","Pantry"],"width":800,"type":"pocket","slide":"end"},': (members) => plan({
    ...grid([2500, 7000], [2000, 5500]),
    "room:Hall": { x: [0, 1], y: [1, 2], "door:1": door("top", 300, 900) },
    "room:Pantry": { x: [0, 1], y: [0, 1] },
    "room:Living": { x: [1, 2], y: [0, 2] },
    ...members
  }),
  '"window":{"wall":"bottom","offset":400,"width":2400,"tall":"ceiling"},': (members) => plan(room("Hall", 4000, 3000, members)),
  '"armchair":{"wall":"left","offset":300,"padding":300,"width":850,"rotate":15}': (members) => plan(room("Living", 5000, 4000, { "door:1": door("bottom", 2200, 900), ...members })),
  '"table":{"wall":"top","offset":1200,"width":1200,"chairs":["front","start","end"]}': (members) => plan(into(kitchen, "room:Kitchen", members)),
  '"table":{"wall":"bottom","offset":1700,"width":900,"shape":"round","chairs":["front","start","end"]}': (members) => plan(room("Nook", 5000, 4000, { "door:1": door("top", 200, 900), ...members })),
  '"sofa":{"wall":"top","offset":1000,"width":2200},': (members) => plan(room("Living", 5000, 4000, { "door:1": door("bottom", 200, 900), ...members })),
  '"partition:1":{"wall":"top","offset":2200,"depth":600},': (members) => plan(room("Bedroom", 5500, 6000, { "door:1": door("bottom", 200, 900), ...members })),
  '"partition":{"wall":"top","offset":1000,"depth":1000,"type":"glass"}': (members) => plan(room("Bath", 3000, 2600, { "door:1": door("bottom", 200, 800), "shower:1": door("top", 0, 1000), ...members })),
  '"partition":{"wall":"right","offset":1800,"depth":2600,"height":1100}': (members) => plan(room("Living", 5000, 5000, { "door:1": door("bottom", 200, 900), ...members })),
  '"desk:1":{"wall":"top","offset":0,"width":1600,"corner":"start","return":1400},': (members) => plan(room("Study", 3600, 3800, {
    type: "office", "door:1": door("bottom", 200, 900), "window:1": door("right", 1500, 1200), ...members
  })),
  '"sofa":{"wall":"top","offset":800,"width":3300,"corner":"start","chaise":"end","return":[1900,1600]}': (members) => plan(room("Living", 5000, 4500, { "door:1": door("bottom", 200, 900), "window:1": door("left", 800, 1500), ...members })),
  '"wardrobe":{"wall":"right","offset":0,"width":1800,"angled":"end"}': (members) => plan(room("Bedroom", 3500, 4000, { "door:1": door("bottom", 200, 900), "window:1": door("top", 800, 1500), ...members })),
  '"desk":{"wall":"top","offset":3200,"width":1000,"type":"vanity"}': (members) => plan(room("Bedroom", 5000, 4000, {
    type: "bedroom",
    "door:1": door("bottom", 200, 900),
    "window:1": door("right", 1000, 1500),
    "bed:1": door("top", 700, 1600),
    ...members
  })),
  '"island":{"wall":"left","offset":1500,"padding":1600,"width":1800,"stools":"front"}': (members) => plan(into(kitchen, "room:Kitchen", { "cabinet:1": door("left", 1500, 1800), ...members })),
  '"cabinet":{"wall":"top","offset":0,"width":3200},': (members) => plan(into(kitchen, "room:Kitchen", members)),
  '"sink":{"wall":"top","offset":0,"width":900,"corner":"start"},': (members) => plan(into(kitchen, "room:Kitchen", members)),
  // Two baths, each in a bathroom of its own.
  '"bathtub:1":{"wall":"top","offset":0,"width":1400,"shape":"quadrant","corner":"start"},': (members) => Object.entries(members).map(([key, value]) => plan(room("Bath", 2800, 3000, { "door:1": door("bottom", 200, 800, { opening: "outward" }), [key]: value }))),
  '"sink":{"wall":"bottom","offset":0,"width":400,"shape":"quadrant","corner":"start"}': (members) => plan(room("WC", 1000, 2100, { "door:1": door("right", 600, 700, { opening: "outward" }), toilet: { wall: "top", offset: 260, width: 380 }, ...members })),
  '"toilet":{"wall":"top","offset":175,"width":450,"type":"squat"}': (members) => plan(room("WC", 900, 1800, { "door:1": door("bottom", 50, 700, { opening: "outward" }), ...members })),
  '"bidet":{"wall":"top","offset":1830,"width":360},': (members) => plan(into(bidets, "room:Bath", members)),
  '"bidet:2":{"wall":"left","offset":1200,"width":360,"type":"wall_hung","boxed":true}': (members) => plan(into(bidets, "room:Ensuite", members)),
  '"hooks":{"wall":"left","offset":300,"width":1000},': (members) => plan(room("Hall", 3000, 4000, { "door:1": door("top", 1500, 900, { opening: "outward" }), ...members })),
  '"cabinet:1":{"wall":"top","offset":0,"width":1200},': (members) => plan(into(kitchen, "room:Kitchen", members)),
  '"sink":{"wall":"left","offset":200,"width":600,"depth":450},': (members) => plan(into(bathroomAndHall, "room:Bathroom", members)),
  '"mirror:2":{"wall":"right","offset":1200,"width":500,"tall":true}': (members) => plan(into(bathroomAndHall, "room:Hall", members)),
  '"bench":{"wall":"right","offset":0,"width":2000,"tiers":3}': (members) => plan({
    ...sauna(4600),
    "room:Sauna": { type: "sauna", x: [2, 3], y: [1, 2], "heater:1": { wall: "right", offset: 2150, padding: 100, width: 450 }, ...members },
    "door:Sauna-Washroom": { between: ["Sauna", "Washroom"], width: 700 }
  })
};

// The add-ons' examples need only check with no errors: a warning may be what the example shows.
const house = {
  ...grid([3000, 6000], [3000]),
  "room:Bedroom": { type: "bedroom", x: [0, 1], y: [0, 1], "window:1": door("left", 1000, 1200) },
  "room:Kitchen": { type: "kitchen", x: [1, 2], y: [0, 1], "door:1": door("bottom", 1000, 900) },
  "door:Kitchen-Bedroom": { between: ["Kitchen", "Bedroom"], width: 800 }
};
const terraces = {
  ...grid([3000, 6000], [3000, 5000]),
  "room:Bedroom": { type: "bedroom", x: [0, 1], y: [0, 1] },
  "room:Kitchen": { type: "kitchen", x: [1, 2], y: [0, 1] },
  "terrace:Terrace": { x: [0, 1], y: [1, 2] },
  "terrace:Porch": { x: [1, 2], y: [1, 2] },
  "door:Kitchen-Bedroom": { between: ["Kitchen", "Bedroom"], width: 800 },
  "door:Kitchen-Porch": { between: ["Kitchen", "Porch"], width: 900 },
  "door:Bedroom-Terrace": { between: ["Bedroom", "Terrace"], width: 900 }
};
const pavilion = {
  ...grid([3000, 6000, 8000, 11000], [3000, 6000, 8000]),
  "room:Living": { type: "living", x: [0, 2], y: [0, 2], "door:1": door("left", 1000, 900) },
  "door:Living-Veranda": { between: ["Living", "Veranda"], width: 900 }
};
const porches = { ...grid([7000, 10000], [2500, 7000]), "room:Hall": { x: [0, 2], y: [1, 2], "door:1": door("left", 1000, 900) } };
const living = room("Living", 5000, 4000, { type: "living", "door:1": door("bottom", 200, 900) });
const garage = room("Garage", 3500, 6000, { type: "garage" });
const garageDoor = { "door:outside-Garage": { between: ["outside", "Garage"], side: "bottom", width: 2500, at: "center", type: "sectional" } };
const plot = (members, more = {}) => ({
  version: "1.0",
  "plot:Lot": {
    points: [[0, 0], [24000, 0], [24000, 24000], [0, 24000]],
    "fence:1": { edge: 1, type: "open", beyond: "road" },
    "gate:Gate": { edge: 1, offset: 2000, width: 3000 },
    "building:House": { plan: "House", at: [8000, 6000] },
    ...members
  },
  "plan:House": house,
  ...more
});
/** The house with a deck along its top, and steps down from it. */
const withDeck = {
  ...house,
  grid: { ...house.grid, lines_y: [...house.grid.lines_y, house.grid.lines_y.at(-1) + 3000] },
  "terrace:Deck": { x: [0, 1], y: [house.grid.lines_y.length, house.grid.lines_y.length + 1], "steps:1": { wall: "top", offset: 500, width: 1500 }, "steps:2": { wall: "right", offset: 500, width: 1500 }, railing: {} }
};
const HASH = "CEE1omWfpnsVKFmYGsKWcSKJYc8xndmnLHWjvrY8L31W";

export const ADDON_SNIPPETS = {
  '"storey:Basement":{': (members) => plan({
    ...grid([3000, 6000], [3000]),
    ...members,
    "storey:Ground": { level: 0,
      ...members["storey:Ground"],
      "room:Living": { type: "living", x: [0, 1], y: [0, 1], "door:1": door("bottom", 1000, 900) },
      "opening:Living-Stair": { between: ["Living", "Stair"], width: 900 }
    }
  }),
  '"vent":{"wall":"right","offset":1200,"width":300}': (members) => plan({
    ...grid([3000, 6000], [3000]),
    "storey:Deep": { level: -2, height: 2700, "room:Bunks": { type: "bedroom", x: [0, 1], y: [0, 1], ...members }, "room:Day": { type: "living", x: [1, 2], y: [0, 1] } },
    "storey:Basement": { level: -1, height: 2700, "room:Store": { x: [0, 1], y: [0, 1] } },
    "storey:Ground": { level: 0, height: 3000, "room:Entry": { x: [0, 1], y: [0, 1], "door:1": door("bottom", 1000, 900) } }
  }),
  '"roof":{}': (members) => plan({ ...house, ...members }),
  '"roof":{"type":"gable"}': (members) => plan({ ...house, ...members }),
  '"roof":{"type":"shed","pitch":12,"down":"top"}': (members) => plan({ ...house, ...members }),
  '"roof":{"type":"flat"}': (members) => plan({ ...house, ...members }),
  '"roof":{"type":"gable","pitch":40,"gables":["Bedroom.left","Kitchen.right"]}': (members) => plan({ ...house, ...members }),
  '"roof":{"covers":["Terrace"]}': (members) => plan({ ...terraces, ...members }),
  '"roof":{"type":"gable","pitch":30,"covers":["Terrace","Porch"]}': (members) => plan({ ...terraces, ...members }),
  '"terrace:Veranda":{"x":[1,3],"y":[2,3]},': (members) => plan({ ...pavilion, ...members }),
  '"bearing":{"y":[0]},': (members) => plan({ ...pavilion, "terrace:Pavilion": { x: [3, 4], y: [0, 1] }, "terrace:Veranda": { x: [1, 3], y: [2, 3] }, ...members }),
  '"terrace:Porch":{"x":[1,2],"y":[0,1],"steps":{"wall":"bottom"},"railing":{}}': (members) => plan({ ...porches, ...members }),
  '"terrace:Deck":{"x":[0,1],"y":[0,1],': (members) => plan({ ...porches, ...members }),
  '"terrace:Porch":{"x":[0,2],"y":[0,1],': (members) => plan({ ...grid([6000, 9000], [2500, 7000]), "room:Hall": { x: [0, 2], y: [1, 2] }, "door:Hall-Porch": { between: ["Hall", "Porch"], width: 1000, at: "center" }, ...members }),
  '"door:outside-Hall":{"between":["outside","Hall"],"side":"bottom","width":1000,"steps":2}': (members) => plan({ ...porches, ...members }),
  '"terrace:Balcony":{"x":[0,1],"y":[0,1],"railing":{"type":"solid"}}': (members) => plan({ ...porches, ...members }),
  '{"version":"1.1","plan:Flat":{': (members) => members,
  '"fireplace:1":{"wall":"top","offset":1600,"width":1200}': (members) => plan(into(living, "room:Living", members)),
  '"fireplace:2":{"wall":"left","offset":0,"width":900,"corner":"start"}': (members) => plan(into(living, "room:Living", members)),
  '"fireplace:3":{"wall":"right","offset":2000,"width":600,"depth":450,"type":"freestanding"}': (members) => plan(into(living, "room:Living", members)),
  '"chimney":{"wall":"top","offset":2000,"width":500}': (members) => plan(into(living, "room:Living", members)),
  '"vent":{"wall":"top","offset":0,"width":300}': (members) => plan(into(kitchen, "room:Kitchen", members)),
  '"door:outside-Garage":{"between":["outside","Garage"],"side":"bottom","width":2500,"at":"center","type":"sectional"}': (members) => plan({ ...garage, ...members }),
  '"car":{"wall":"top","offset":750,"padding":700,"width":2000}': (members) => plan({ ...into(garage, "room:Garage", members), ...garageDoor }),
  '"barbecue":{"wall":"bottom","offset":1000,"padding":3000,"width":1400}': (members) => plan({
    ...grid([4000], [3000, 9000]),
    "room:Living": { type: "living", x: [0, 1], y: [0, 1], "door:1": door("left", 1000, 900) },
    "terrace:Patio": { x: [0, 1], y: [1, 2], ...members },
    "door:Living-Patio": { between: ["Living", "Patio"], width: 900 }
  }),
  // A courtyard 5000mm square, with a room below it and one on each other side.
  '"terrace:Court":{"type":"garden","x":[1,2],"y":[1,2],': (members) => plan({
    ...grid([4000, 9700, 13700], [4000, 9700, 13700]),
    ...members,
    "room:Living": { type: "living", x: [0, 3], y: [0, 1], window: { wall: "bottom", offset: 2000, width: 1500 } },
    "room:West": { x: [0, 1], y: [1, 3] },
    "room:East": { x: [2, 3], y: [1, 3] },
    "room:North": { x: [1, 2], y: [2, 3] },
    "door:Front": { between: ["outside", "Living"], side: "bottom", width: 1000 },
    "door:West": { between: ["Living", "West"], width: 800 },
    "door:East": { between: ["Living", "East"], width: 800 },
    "door:North": { between: ["West", "North"], width: 800 },
    "door:Court": { between: ["Living", "Court"], width: 900, at: "center" }
  }),
  '"plant":{"wall":"left","offset":100,"padding":100,"width":800,"type":"palm"},': (members) => plan({
    ...grid([5000], [4500]),
    "room:Living": { x: [0, 1], y: [0, 1], ...members, "door:1": door("bottom", 3500, 900), "window:1": door("left", 2000, 1500) }
  }),
  // The plot's plan is written {...}: the house above stands in for it.
  "{": (whole) => ({ ...whole, "plan:House": house }),
  '"building:House":{"hash":"CEE1omWfpnsVKFmYGsKWcSKJYc8xndmnLHWjvrY8L31W","width":10000,"depth":10000,"at":[8000,6000],"entrance":"bottom","surround":1000}': (members) => {
    const whole = plot(members);
    delete whole["plan:House"];
    return whole;
  },
  '"building:Sauna":{"hash":"...","width":4000,"depth":3000,"from":"House.bottom_right","at":[3000,0],"entrance":"left"}': (members) => plot({ "building:Sauna": { ...members["building:Sauna"], hash: HASH } }),
  '"carport:Cars":{"width":3500,"depth":6000,"at":[11000,3000],"entrance":"bottom"},': (members) => plot({ ...members, "building:House": { plan: "House", at: [2000, 10000] } }),
  '"carport:Guests":{"width":3500,"depth":6000,"at":[15000,3000],"roof":{"type":"hip","pitch":30}}': (members) => plot({ ...members, "building:House": { plan: "House", at: [2000, 10000] } }),
  '"pool:Pool":{"width":8000,"depth":4000,"from":"House.top_left","at":[0,3000],"steps":"start"}': (members) => plot(members),
  '"path:Walk":{"from":"Front","to":"House"},': (members) => plot(
    { "gate:Front": { edge: 1, offset: 12000 }, "gate:Side": { edge: 2 }, "pool:Pool": { width: 6000, depth: 3000, from: "House.top_left", at: [0, 5000] }, ...members },
    { "plan:House": withDeck }
  ),
  '"group:Bedroom":{"label":"The bedroom","default":"Couple"},': (members) => plan({
    ...grid([4000, 6000], [4000]),
    ...members,
    "room:Bedroom": { type: "bedroom", x: [0, 1], y: [0, 1], ...members["room:Bedroom"], "door:1": door("bottom", 2500, 900), "window:1": door("top", 2500, 1200) }
  }),
  '"group:Parking":{"default":"Carport"},': (members) => plot(members, { "plan:Garage": garage })
};

/**
 * The examples printed in a text: each run of lines indented four spaces that holds JSON members (or a whole plan),
 * and each plan or patch printed from the first column, as {"plan:...":{...}}. Returns their texts unindented.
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
