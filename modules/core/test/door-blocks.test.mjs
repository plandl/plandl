// node --test modules/core/test/*.test.mjs (after npm run build) — DOOR_BLOCKS_DOORWAY and POCKET_WALL_FIXTURE.
import assert from "node:assert/strict";
import { test } from "node:test";
import { orientSource, parseLines, resolvePlan } from "@plandl/core/internal";

// A bedroom over a living room, its ensuite to the right: the ensuite's door is in the corner by the bedroom's.
const plan = (bedroomDoor, ensuiteDoor, ...lines) => ["VERSION 1.0", "GRID LINES_X=[4m,6.2m] LINES_Y=[3m,6.6m]",
  "ROOM NAME=Living X=[0,2] Y=[0,1]", "ROOM NAME=Bedroom X=[0,1] Y=[1,2]", "ROOM NAME=Ensuite X=[1,2] Y=[1,2]",
  "DOOR BETWEEN=[OUTSIDE,Living] SIDE=LEFT WIDTH=900mm AT=CENTER", bedroomDoor, ensuiteDoor, ...lines].join("\n") + "\n";
const bedroom = (hinge, at = "AT=END") => `DOOR BETWEEN=[Living,Bedroom] WIDTH=900mm ${at} HINGE=${hinge}`;
const pocket = "DOOR BETWEEN=[Ensuite,Bedroom] WIDTH=800mm AT=START TYPE=POCKET SLIDE=END";

function found(source, code) {
  const parsed = parseLines(source);
  const { diagnostics } = resolvePlan(parsed.document, parsed.diagnostics);
  assert.deepEqual(diagnostics.filter((entry) => entry.severity === "error"), []);
  return diagnostics.filter((entry) => entry.code === code).map((entry) => entry.message);
}
const blocked = (...lines) => found(plan(...lines), "DOOR_BLOCKS_DOORWAY");
const fixtures = (...lines) => found(plan(bedroom("RIGHT"), pocket, ...lines), "POCKET_WALL_FIXTURE");

test("DOOR_BLOCKS_DOORWAY: a door standing open in front of another doorway, and the HINGE that clears it", () => {
  const [message, ...rest] = blocked(bedroom("LEFT"), pocket);
  assert.deepEqual(rest, []);
  assert.match(message, /^The door between Bedroom and Living blocks the pocket door between Bedroom and Ensuite when it stands open/);
  assert.match(message, /it covers 650mm of the 700mm you walk through, 150mm from the wall\. Write HINGE=RIGHT to hang it/);
  assert.deepEqual(blocked(bedroom("RIGHT"), pocket), []);
  // Turned and mirrored, it is the same one warning, and its HINGE still clears it.
  for (const turns of [0, 1, 2, 3]) {
    for (const mirror of [false, true]) {
      const turned = orientSource(plan(bedroom("LEFT"), pocket), turns, mirror);
      const [again, ...others] = found(turned, "DOOR_BLOCKS_DOORWAY");
      assert.deepEqual(others, []);
      const hinge = again.match(/Write HINGE=(LEFT|RIGHT)/)[1];
      const line = turned.split("\n").find((text) => /^DOOR .*Living,Bedroom/.test(text));
      assert.match(line, /HINGE=(LEFT|RIGHT)/);
      assert.deepEqual(found(turned.replace(line, line.replace(/HINGE=\w+/, `HINGE=${hinge}`)), "DOOR_BLOCKS_DOORWAY"), []);
    }
  }
});

test("a doorway without a door is blocked the same way, one further off or half covered is not", () => {
  assert.match(blocked(bedroom("LEFT"), "OPENING BETWEEN=[Ensuite,Bedroom] WIDTH=800mm AT=START")[0], /blocks the opening between Bedroom and Ensuite .* covers 700mm of the 800mm/);
  // The leaf stands 550mm, then 600mm from the ensuite's wall.
  const at = (offset) => blocked(`DOOR WALL=Bedroom_BOTTOM OFFSET=${offset}mm WIDTH=900mm HINGE=LEFT`, pocket);
  assert.match(at(2500)[0], /, 550mm from the wall/);
  assert.deepEqual(at(2450), []);
  // The doorway starts 600mm up the wall, so the 800mm leaf covers 150mm of it.
  assert.deepEqual(blocked(bedroom("LEFT"), "DOOR WALL=Bedroom_RIGHT OFFSET=600mm WIDTH=800mm TYPE=POCKET SLIDE=END"), []);
});

test("doors that collide are said once, and a door to the outside is shut behind you", () => {
  const both = plan(bedroom("LEFT"), "DOOR BETWEEN=[Ensuite,Bedroom] WIDTH=800mm AT=START HINGE=RIGHT");
  assert.equal(found(both, "DOOR_SWINGS_COLLIDE").length, 1);
  assert.deepEqual(found(both, "DOOR_BLOCKS_DOORWAY"), []);
  const entrance = plan("DOOR BETWEEN=[OUTSIDE,Bedroom] SIDE=TOP WIDTH=900mm AT=END HINGE=RIGHT", "DOOR WALL=Bedroom_RIGHT OFFSET=2.6m WIDTH=800mm TYPE=POCKET SLIDE=START");
  const hinges = [entrance, entrance.replace("AT=END HINGE=RIGHT", "AT=END HINGE=LEFT")];
  for (const source of hinges) assert.deepEqual(found(source, "DOOR_BLOCKS_DOORWAY"), []);
});

test("POCKET_WALL_FIXTURE: no pipes or screws where a pocket's leaf slides, on either side of the wall", () => {
  // The pocket runs from OFFSET 900mm to 1700mm.
  const [basin] = fixtures("SINK WALL=Ensuite_LEFT OFFSET=1.2m WIDTH=700mm");
  assert.match(basin, /^The sink in Ensuite has its pipes in the wall that the pocket door between Bedroom and Ensuite/);
  assert.match(basin, /hollow for 800mm past the end of the door\. .*OFFSET of at most 200mm or at least 1700mm/);
  assert.match(fixtures("WALL_CABINET WALL=Bedroom_RIGHT OFFSET=1.6m WIDTH=800mm")[0], /The wall cabinet in Bedroom is screwed to the wall .* OFFSET of at most 100mm or at least 1700mm/);
  assert.equal(fixtures("HOOKS WALL=Bedroom_RIGHT OFFSET=1m WIDTH=600mm").length, 1);
  assert.deepEqual(fixtures("SINK WALL=Ensuite_LEFT OFFSET=1.7m WIDTH=700mm", "WALL_CABINET WALL=Bedroom_RIGHT OFFSET=1.7m WIDTH=800mm"), []);
});

test("what only stands by a pocket's wall, or is light enough to glue, is fine there", () => {
  assert.deepEqual(fixtures("WARDROBE WALL=Bedroom_RIGHT OFFSET=1m WIDTH=2m"), []);
  assert.deepEqual(fixtures("MIRROR WALL=Ensuite_LEFT OFFSET=1m WIDTH=500mm"), []);
  // A basin whose middle, with its pipes, is past the pocket; one on the facing wall; a shower in the corner beside it.
  assert.deepEqual(fixtures("SINK WALL=Ensuite_LEFT OFFSET=1.4m WIDTH=1m"), []);
  assert.deepEqual(fixtures("SINK WALL=Ensuite_RIGHT OFFSET=1.2m WIDTH=700mm"), []);
  assert.deepEqual(fixtures("SHOWER WALL=Ensuite_BOTTOM OFFSET=0mm PADDING=1m WIDTH=900mm"), []);
  // A sliding leaf runs on the wall's face, so the wall itself is whole.
  assert.deepEqual(found(plan(bedroom("RIGHT"), pocket.replace("POCKET", "SLIDING"), "SINK WALL=Ensuite_LEFT OFFSET=1.2m WIDTH=700mm"), "POCKET_WALL_FIXTURE"), []);
});
