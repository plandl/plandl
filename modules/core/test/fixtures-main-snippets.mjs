// A plan round every example in the main specification, for spec.test.mjs: each example is checked as it is printed, in
// the plan its names speak of. The key is the example's first line; the value writes the plan around the whole example.

const bathroom = (name) => `GRID LINES_X=[3m] LINES_Y=[3m]
ROOM NAME=${name} X=[0,1] Y=[0,1]
DOOR WALL=${name}_BOTTOM OFFSET=200mm WIDTH=800mm OPENING=OUTWARD`;
const kitchen = `GRID LINES_X=[5m] LINES_Y=[5m]
ROOM NAME=Kitchen X=[0,1] Y=[0,1]
DOOR WALL=Kitchen_BOTTOM OFFSET=200mm WIDTH=900mm`;
const sauna = `GRID LINES_X=[1m,2m,4.1m] LINES_Y=[2m,4.8m]
ROOM NAME=Washroom X=[0,2] Y=[1,2]
ROOM NAME=Store X=[0,1] Y=[0,1]
ROOM NAME=Lobby X=[1,3] Y=[0,1]
SHOWER WALL=Washroom_TOP OFFSET=0mm WIDTH=900mm
DOOR WALL=Lobby_BOTTOM OFFSET=1.5m WIDTH=900mm
DOOR BETWEEN=[Lobby,Store] WIDTH=800mm
DOOR BETWEEN=[Store,Washroom] WIDTH=800mm`;

export const MAIN_SNIPPETS = {
  'ROOM NAME=MainBedroom LABEL="Main bedroom" TYPE=BEDROOM X=[0,2] Y=[0,1]': (example) => `GRID LINES_X=[2m,4m] LINES_Y=[3.5m,5m]
ROOM NAME=Hall X=[0,1] Y=[1,2]
ROOM NAME=Store X=[1,2] Y=[1,2]
${example}
DOOR WALL=Hall_TOP OFFSET=300mm WIDTH=900mm
DOOR BETWEEN=[Store,Hall] WIDTH=800mm
WINDOW WALL=MainBedroom_BOTTOM OFFSET=1m WIDTH=1.8m
BED WALL=MainBedroom_RIGHT OFFSET=700mm WIDTH=1.6m`,
  "GRID LINES_X=[3m,5m] LINES_Y=[3m,4.5m]": (example) => `${example}
ROOM NAME=Hall X=[0,1] Y=[1,2]
DOOR WALL=Hall_TOP OFFSET=300mm WIDTH=900mm
DOOR WALL=Hall_BOTTOM OFFSET=1.5m WIDTH=800mm OPENING=OUTWARD
WINDOW WALL=Living_BOTTOM OFFSET=1m WIDTH=2m`,
  "ROOM NAME=Bedroom X=[0,1] Y=[0,1] MERGE=[BedNook]": (example) => `GRID LINES_X=[3m,5m] LINES_Y=[3m,6m]
${example}
DOOR WALL=Living_TOP OFFSET=300mm WIDTH=900mm
DOOR BETWEEN=[Living,Bedroom] SIDE=DIAGONAL WIDTH=800mm`,
  "ROOM NAME=Sauna TYPE=SAUNA X=[2,3] Y=[1,2]": (example) => `${sauna}
${example}`,
  "GRID LINES_X=[4m,7m] LINES_Y=[3m,6m]": (example) => `${example}
ROOM NAME=Living TYPE=LIVING X=[0,1] Y=[0,2]
ROOM NAME=Hall X=[1,2] Y=[1,2]
DOOR WALL=Hall_TOP OFFSET=300mm WIDTH=900mm
DOOR BETWEEN=[Hall,Living] WIDTH=800mm
DOOR BETWEEN=[Hall,Pantry] WIDTH=800mm
DOOR BETWEEN=[Hall,Closet] WIDTH=800mm
WINDOW WALL=Living_LEFT OFFSET=1m WIDTH=2m`,
  "GRID LINES_X=[4m,8m] LINES_Y=[3m,6m]": (example) => `${example}
DOOR WALL=Living_BOTTOM OFFSET=300mm WIDTH=900mm
WINDOW WALL=Living_TOP OFFSET=1m WIDTH=3m`,
  "DOOR BETWEEN=[Hall,Pantry] WIDTH=800mm TYPE=POCKET SLIDE=END": (example) => `GRID LINES_X=[2.5m,7m] LINES_Y=[2m,5.5m]
ROOM NAME=Hall X=[0,1] Y=[1,2]
ROOM NAME=Pantry X=[0,1] Y=[0,1]
ROOM NAME=Living X=[1,2] Y=[0,2]
DOOR WALL=Hall_TOP OFFSET=300mm WIDTH=900mm
${example}`,
  "WINDOW WALL=Hall_BOTTOM OFFSET=400mm WIDTH=2.4m TALL=CEILING": (example) => `GRID LINES_X=[4m] LINES_Y=[3m]
ROOM NAME=Hall X=[0,1] Y=[0,1]
${example}`,
  "TABLE WALL=Kitchen_TOP OFFSET=1.2m WIDTH=1.2m CHAIRS=[FRONT,START,END]": (example) => `${kitchen}
${example}`,
  "TABLE WALL=Nook_BOTTOM OFFSET=1.7m WIDTH=900mm SHAPE=ROUND CHAIRS=[FRONT,START,END]": (example) => `GRID LINES_X=[5m] LINES_Y=[4m]
ROOM NAME=Nook X=[0,1] Y=[0,1]
DOOR WALL=Nook_TOP OFFSET=200mm WIDTH=900mm
${example}`,
  "SOFA WALL=Living_TOP OFFSET=1m WIDTH=2.2m": (example) => `GRID LINES_X=[5m] LINES_Y=[4m]
ROOM NAME=Living X=[0,1] Y=[0,1]
DOOR WALL=Living_BOTTOM OFFSET=200mm WIDTH=900mm
${example}`,
  "DESK WALL=Bedroom_TOP OFFSET=3.2m WIDTH=1m TYPE=VANITY": (example) => `GRID LINES_X=[5m] LINES_Y=[4m]
ROOM NAME=Bedroom TYPE=BEDROOM X=[0,1] Y=[0,1]
DOOR WALL=Bedroom_BOTTOM OFFSET=200mm WIDTH=900mm
WINDOW WALL=Bedroom_RIGHT OFFSET=1m WIDTH=1.5m
BED WALL=Bedroom_TOP OFFSET=700mm WIDTH=1.6m
${example}`,
  "ISLAND WALL=Kitchen_LEFT OFFSET=1.5m PADDING=1.6m WIDTH=1.8m STOOLS=FRONT": (example) => `${kitchen}
CABINET WALL=Kitchen_LEFT OFFSET=1.5m WIDTH=1.8m
${example}`,
  "CABINET WALL=Kitchen_TOP OFFSET=0mm WIDTH=3.2m": (example) => `${kitchen}
${example}`,
  "BATHTUB WALL=Bath_TOP OFFSET=0 WIDTH=1.4m QUADRANT=START": (example) => example.split("\n").map((line) => `${bathroom("Bath").replace("[3m]", "[2.8m]")}
${line}`),
  "TOILET WALL=WC_TOP OFFSET=175mm WIDTH=450mm TYPE=SQUAT": (example) => `GRID LINES_X=[900mm] LINES_Y=[1.8m]
ROOM NAME=WC X=[0,1] Y=[0,1]
DOOR WALL=WC_BOTTOM OFFSET=50mm WIDTH=700mm OPENING=OUTWARD
${example}`,
  "BIDET WALL=Bath_TOP OFFSET=1.83m WIDTH=360mm": (example) => `GRID LINES_X=[3.5m,6.5m] LINES_Y=[3m]
ROOM NAME=Bath X=[0,1] Y=[0,1]
ROOM NAME=Ensuite X=[1,2] Y=[0,1]
DOOR WALL=Bath_BOTTOM OFFSET=200mm WIDTH=800mm OPENING=OUTWARD
DOOR WALL=Ensuite_BOTTOM OFFSET=1.5m WIDTH=800mm OPENING=OUTWARD
${example}`,
  "HOOKS WALL=Hall_LEFT OFFSET=300mm WIDTH=1m": (example) => `GRID LINES_X=[3m] LINES_Y=[4m]
ROOM NAME=Hall X=[0,1] Y=[0,1]
DOOR WALL=Hall_TOP OFFSET=1.5m WIDTH=900mm OPENING=OUTWARD
${example}`,
  "CABINET WALL=Kitchen_TOP OFFSET=0mm WIDTH=1.2m": (example) => `${kitchen}
${example}`,
  "SINK WALL=Bathroom_LEFT OFFSET=200mm WIDTH=600mm DEPTH=450mm": (example) => `GRID LINES_X=[3m,6m] LINES_Y=[3m]
ROOM NAME=Bathroom X=[0,1] Y=[0,1]
ROOM NAME=Hall X=[1,2] Y=[0,1]
DOOR WALL=Hall_BOTTOM OFFSET=200mm WIDTH=900mm
DOOR BETWEEN=[Hall,Bathroom] WIDTH=800mm AT=END
${example}`,
  "BENCH WALL=Sauna_RIGHT OFFSET=0mm WIDTH=2m TIERS=3": (example) => `${sauna.replace("4.1m", "4.6m")}
ROOM NAME=Sauna TYPE=SAUNA X=[2,3] Y=[1,2]
HEATER WALL=Sauna_RIGHT OFFSET=2.15m PADDING=100mm WIDTH=450mm
DOOR BETWEEN=[Sauna,Washroom] WIDTH=700mm
${example}`
};

/** The examples printed in a text: its runs of indented PlanDL lines, an indented sentence between two joining them. */
export function snippetsOf(text) {
  const runs = [];
  let run;
  for (const line of text.split("\n")) {
    if (/^ {4}[A-Z_]+ ([A-Z_]+=|#)/.test(line)) (run ??= runs[runs.push([]) - 1]).push(line.trim());
    else if (!/^ {4}# /.test(line)) run = undefined;
  }
  return runs.map((lines) => lines.join("\n"));
}
