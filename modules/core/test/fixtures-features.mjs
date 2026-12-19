// Plans and changesets that use named grid lines, options and changesets together, for features-together.test.mjs and
// scripts/cli-features.test.mjs.

// The core example's flat with a deeper living room, which is either open (the default) or split at the named line
// Split into a living room and a study. Valid with no warnings in every selection check makes.
export const SPLIT_HOUSE = [
  "VERSION 1.0",
  "GRID LINES_X=[4.1m,5.4m,7.2m] LINES_Y=[3m,7m]",
  "GRIDLINE NAME=Split X=2.5m",
  "ROOM NAME=Bedroom TYPE=BEDROOM X=[0,1] Y=[0,1]",
  "ROOM NAME=Hall TYPE=CIRCULATION X=[1,2] Y=[0,1]",
  "ROOM NAME=Bath TYPE=BATHROOM X=[2,3] Y=[0,1]",
  "ROOM NAME=Kitchen TYPE=KITCHEN X=[2,3] Y=[1,2]",
  "DOOR BETWEEN=[OUTSIDE,Hall] SIDE=BOTTOM WIDTH=1m AT=CENTER",
  "DOOR BETWEEN=[Hall,Bedroom] WIDTH=800mm AT=END",
  "DOOR BETWEEN=[Hall,Bath] WIDTH=800mm",
  "OPENING BETWEEN=[Hall,Living] WIDTH=1m AT=CENTER",
  "OPENING BETWEEN=[Living,Kitchen] WIDTH=1.2m AT=START",
  "WINDOW WALL=Bedroom_BOTTOM OFFSET=2.3m WIDTH=1m",
  "WINDOW WALL=Kitchen_RIGHT OFFSET=1m WIDTH=1m",
  "BED WALL=Bedroom_LEFT OFFSET=650mm WIDTH=1.6m NIGHTSTANDS=BOTH",
  "WARDROBE WALL=Bedroom_RIGHT OFFSET=0mm WIDTH=1.6m",
  "TV_STAND WALL=Living_RIGHT OFFSET=1.4m WIDTH=1.4m",
  "SINK WALL=Kitchen_TOP OFFSET=0mm WIDTH=800mm",
  "OVEN WALL=Kitchen_TOP OFFSET=800mm WIDTH=600mm",
  "FRIDGE WALL=Kitchen_RIGHT OFFSET=0mm WIDTH=600mm",
  "SHOWER WALL=Bath_TOP OFFSET=0mm WIDTH=900mm",
  "SINK WALL=Bath_RIGHT OFFSET=1.2m WIDTH=600mm",
  "TOILET WALL=Bath_RIGHT OFFSET=300mm WIDTH=500mm",
  "",
  "# The living room: one open room, or a study split off at the named line Split.",
  "GROUP NAME=Layout LABEL=\"Living room\"",
  "ROOM NAME=Living TYPE=LIVING X=[0,2] Y=[1,2] OPTION=Open GROUP=Layout",
  "WINDOW WALL=Living_TOP OFFSET=1.5m WIDTH=2m OPTION=Open",
  "SOFA WALL=Living_LEFT OFFSET=200mm PADDING=100mm WIDTH=2.2m OPTION=Open",
  "ROOM NAME=Living TYPE=LIVING X=[Split,2] Y=[1,2] OPTION=Study GROUP=Layout",
  "ROOM NAME=Study TYPE=OFFICE X=[0,Split] Y=[1,2] OPTION=Study",
  "DOOR BETWEEN=[Living,Study] WIDTH=800mm AT=START OPTION=Study",
  "WINDOW WALL=Living_TOP OFFSET=600mm WIDTH=1.4m OPTION=Study",
  "WINDOW WALL=Study_TOP OFFSET=700mm WIDTH=1.2m OPTION=Study",
  "DESK WALL=Study_LEFT OFFSET=500mm WIDTH=1.2m OPTION=Study",
  "SOFA WALL=Living_TOP OFFSET=100mm PADDING=100mm WIDTH=1.8m OPTION=Study",
  ""
].join("\n");

// A porch in front of the hall, a checkbox in a new group, on a new named line: the hall's door then opens onto it.
export const PORCH_CHANGES = [
  "GRIDLINE NAME=Front Y=-1.2m",
  "GROUP NAME=Outside PICK=ANY",
  "TERRACE NAME=Porch X=[1,2] Y=[Front,0] OPTION=Porch GROUP=Outside",
  "REPLACE DOOR BETWEEN=[OUTSIDE,Hall]",
  "DOOR WALL=Hall_BOTTOM OFFSET=100mm WIDTH=1m",
  ""
].join("\n");
