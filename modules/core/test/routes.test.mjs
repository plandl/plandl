// node --test modules/core/test/*.test.mjs (after npm run build) — routes from the front door: private rooms through a
// day room, rooms reached only from outside, and day rooms deeper than the bedrooms.
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseLines, resolvePlan } from "@plandl/core/internal";

const plan = (...lines) => ["VERSION 1.0", ...lines].join("\n") + "\n";
const CODES = ["PRIVATE_THROUGH_DAY_ROOM", "ROOM_ONLY_FROM_OUTSIDE", "DAY_ROOM_DEEPER", "ACCESS_THROUGH_ROOM"];

/** The route warnings, as [code, message] pairs; the plan must have no errors. */
function routes(source) {
  const parsed = parseLines(source, { builtin: true });
  const resolved = resolvePlan(parsed.document, parsed.diagnostics);
  assert.deepEqual(resolved.diagnostics.filter((diagnostic) => diagnostic.severity === "error"), []);
  return resolved.diagnostics.filter((diagnostic) => CODES.includes(diagnostic.code)).map((diagnostic) => [diagnostic.code, diagnostic.message]);
}

/** A hall, a living room and a kitchen along the front; behind them a corridor to two bedrooms and a bathroom. */
const wing = (...lines) => plan(
  "GRID LINES_X=[3m,6m,9m] LINES_Y=[4m,5.2m,9m]",
  "ROOM NAME=Hall TYPE=CIRCULATION X=[0,1] Y=[0,1]",
  "ROOM NAME=Living TYPE=LIVING X=[1,2] Y=[0,1]",
  "ROOM NAME=Kitchen TYPE=KITCHEN X=[2,3] Y=[0,1]",
  "ROOM NAME=Corridor TYPE=CIRCULATION X=[0,3] Y=[1,2]",
  "ROOM NAME=Bed TYPE=BEDROOM X=[0,1] Y=[2,3]",
  "ROOM NAME=Bath TYPE=BATHROOM X=[1,2] Y=[2,3]",
  "ROOM NAME=Bed2 TYPE=BEDROOM X=[2,3] Y=[2,3]",
  "DOOR BETWEEN=[OUTSIDE,Hall] SIDE=BOTTOM WIDTH=900mm",
  "OPENING BETWEEN=[Living,Kitchen] WIDTH=900mm",
  "DOOR BETWEEN=[Corridor,Bed] WIDTH=800mm",
  "DOOR BETWEEN=[Corridor,Bath] WIDTH=800mm",
  "DOOR BETWEEN=[Corridor,Bed2] WIDTH=800mm",
  ...lines
);

test("a living room that leads on to a hall serving the bedrooms is a plan, not a flaw", () => {
  assert.deepEqual(routes(wing("DOOR BETWEEN=[Hall,Living] WIDTH=900mm", "DOOR BETWEEN=[Living,Corridor] WIDTH=900mm")), []);
  assert.deepEqual(routes(wing("DOOR BETWEEN=[Hall,Living] WIDTH=900mm", "DOOR BETWEEN=[Kitchen,Corridor] WIDTH=900mm")), []);
});

/** A hall and a living room on the ground storey, a stair beside them, and a bedroom and a bathroom upstairs. */
const upstairs = (...lines) => plan(
  "GRID LINES_X=[3m,6m,8m] LINES_Y=[4m,8m]",
  "STOREY NAME=Ground",
  "ROOM NAME=Hall TYPE=CIRCULATION X=[0,1] Y=[0,2]",
  "ROOM NAME=Living TYPE=LIVING X=[1,2] Y=[0,2]",
  "STAIR NAME=Stair X=[2,3] Y=[0,2] UP=TOP",
  "DOOR BETWEEN=[OUTSIDE,Hall] SIDE=BOTTOM WIDTH=900mm",
  "DOOR BETWEEN=[Hall,Living] WIDTH=900mm",
  ...lines,
  "STOREY NAME=Upper",
  "ROOM NAME=Landing TYPE=CIRCULATION X=[1,2] Y=[0,2]",
  "ROOM NAME=Bed TYPE=BEDROOM X=[0,1] Y=[0,2]",
  "ROOM NAME=Bath TYPE=BATHROOM X=[1,2] Y=[0,1]",
  "OPENING BETWEEN=[Landing,Stair] WIDTH=900mm AT=END",
  "DOOR BETWEEN=[Landing,Bed] WIDTH=800mm"
).replace("ROOM NAME=Landing TYPE=CIRCULATION X=[1,2] Y=[0,2]", "ROOM NAME=Landing TYPE=CIRCULATION X=[1,2] Y=[1,2]").replace("ROOM NAME=Bath TYPE=BATHROOM X=[1,2] Y=[0,1]", "ROOM NAME=Bath TYPE=BATHROOM X=[1,2] Y=[0,1]\nDOOR BETWEEN=[Landing,Bath] WIDTH=800mm");

test("a stair entered only from the living room is reported, with what gives it a way round", () => {
  const [[code, message]] = routes(upstairs("OPENING BETWEEN=[Living,Stair] WIDTH=900mm AT=START"));
  assert.equal(code, "PRIVATE_THROUGH_DAY_ROOM");
  assert.match(message, /^Every way from the front door to Bed and Bath goes through Living, a living room \(Hall > Living > Stair > Landing > Bed\)/);
});

test("a front door into the living room makes it the hall: nothing is crossed", () => {
  const source = wing("DOOR BETWEEN=[Living,Corridor] WIDTH=900mm", "DOOR BETWEEN=[Living,Hall] WIDTH=900mm")
    .replace("DOOR BETWEEN=[OUTSIDE,Hall] SIDE=BOTTOM", "DOOR BETWEEN=[OUTSIDE,Living] SIDE=BOTTOM");
  assert.deepEqual(routes(source), []);
});

/** A small home: a porch, a living room, and two bedrooms off it. */
const cottage = (...lines) => plan(
  "GRID LINES_X=[2m,6m,9m] LINES_Y=[4m,8m]",
  "ROOM NAME=Porch TYPE=CIRCULATION X=[0,1] Y=[0,1]",
  "ROOM NAME=Living TYPE=LIVING X=[1,3] Y=[0,1]",
  "ROOM NAME=Bed TYPE=BEDROOM X=[0,2] Y=[1,2]",
  "ROOM NAME=Bed2 TYPE=BEDROOM X=[2,3] Y=[1,2]",
  "DOOR BETWEEN=[OUTSIDE,Porch] SIDE=BOTTOM WIDTH=900mm",
  "DOOR BETWEEN=[Porch,Living] WIDTH=900mm",
  "DOOR BETWEEN=[Living,Bed2] WIDTH=800mm",
  ...lines
);

test("bedrooms off the living room of a small home are its plan, unless another bedroom has a way of its own", () => {
  assert.deepEqual(routes(cottage("DOOR BETWEEN=[Living,Bed] WIDTH=800mm AT=END")), []);
  assert.deepEqual(routes(cottage("DOOR BETWEEN=[Porch,Bed] WIDTH=800mm")), [[
    "PRIVATE_THROUGH_DAY_ROOM",
    "Every way from the front door to Bed2 goes through Living, a living room (Porch > Living > Bed2): guests and family share one way through the room people sit and eat in. Open it off a hall instead: move it beside Porch, or run a hall to it."
  ]]);
});

test("a room whose doors lead only outside is reported, with a door to a room beside it", () => {
  const source = plan(
    "GRID LINES_X=[3m,6m] LINES_Y=[4m]",
    "ROOM NAME=Hall TYPE=CIRCULATION X=[0,1] Y=[0,1]",
    "ROOM NAME=Study TYPE=OFFICE X=[1,2] Y=[0,1]",
    "DOOR BETWEEN=[OUTSIDE,Hall] SIDE=BOTTOM WIDTH=900mm",
    "DOOR BETWEEN=[OUTSIDE,Study] SIDE=BOTTOM WIDTH=900mm"
  );
  assert.deepEqual(routes(source), [[
    "ROOM_ONLY_FROM_OUTSIDE",
    "Study can be reached only from outside: its doors lead only to the outside, so nobody gets to it from inside the house. Add a door to Hall, for example DOOR BETWEEN=[Hall,Study] WIDTH=900mm."
  ]]);
  // A store, a garage, a sauna, a bathroom or a WC may be an outbuilding's.
  assert.deepEqual(routes(source.replace("TYPE=OFFICE", "TYPE=STORAGE")), []);
  // Nor is a boiler room or a laundry with its own door outside.
  assert.deepEqual(routes(source.replace("TYPE=OFFICE", "TYPE=UTILITY")), []);
  // A door to a carport is a door outside.
  const carport = plan(
    "GRID LINES_X=[3m,6m] LINES_Y=[4m,10m]",
    "ROOM NAME=Hall TYPE=CIRCULATION X=[0,1] Y=[0,1]",
    "ROOM NAME=Study TYPE=OFFICE X=[1,2] Y=[0,1]",
    "TERRACE NAME=Port TYPE=CARPORT X=[1,2] Y=[1,2]",
    "DOOR BETWEEN=[OUTSIDE,Hall] SIDE=BOTTOM WIDTH=900mm",
    "DOOR BETWEEN=[Port,Study] WIDTH=900mm"
  );
  assert.match(routes(carport)[0][1], /^Study can be reached only from outside: its doors lead only to Port/);
});

/** A hall with a bedroom off it, and a corridor on to the living room and the kitchen beyond it. */
const deep = (...lines) => plan(
  "GRID LINES_X=[3m,6m,9m] LINES_Y=[4m,8m]",
  "ROOM NAME=Hall TYPE=CIRCULATION X=[0,1] Y=[0,1]",
  "ROOM NAME=Bed TYPE=BEDROOM X=[1,2] Y=[0,1]",
  "ROOM NAME=Corridor TYPE=CIRCULATION X=[0,1] Y=[1,2]",
  "ROOM NAME=Living TYPE=LIVING X=[1,2] Y=[1,2]",
  "ROOM NAME=Kitchen TYPE=KITCHEN X=[2,3] Y=[0,2]",
  "DOOR BETWEEN=[OUTSIDE,Hall] SIDE=BOTTOM WIDTH=900mm",
  "DOOR BETWEEN=[Hall,Bed] WIDTH=800mm",
  "DOOR BETWEEN=[Hall,Corridor] WIDTH=900mm",
  "DOOR BETWEEN=[Corridor,Living] WIDTH=900mm",
  ...lines
);

test("a kitchen two doorways deeper than the nearest bedroom is reported", () => {
  assert.deepEqual(routes(deep("OPENING BETWEEN=[Living,Kitchen] WIDTH=900mm")), [[
    "DAY_ROOM_DEEPER",
    "Kitchen is 3 doorways in from the front door (Hall > Corridor > Living > Kitchen), and Bed only 1 (Hall > Bed): the rooms everyone uses are usually nearer the door than the bedrooms. Move it nearer the front door, or the bedrooms further from it."
  ]]);
  // As deep as the bedroom is fine.
  assert.deepEqual(routes(deep("OPENING BETWEEN=[Living,Kitchen] WIDTH=900mm").replace("DOOR BETWEEN=[Hall,Bed]", "DOOR BETWEEN=[Living,Bed]")), []);
});
