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

// The split house with a porch in front of the hall, a checkbox in a new group on a new named line: the hall's door
// then opens onto it.
export const SPLIT_HOUSE_WITH_PORCH = [
  "VERSION 1.0",
  "GRID LINES_X=[4.1m,5.4m,7.2m] LINES_Y=[3m,7m]",
  "GRIDLINE NAME=Split X=2.5m",
  "GRIDLINE NAME=Front Y=-1.2m",
  "ROOM NAME=Bedroom TYPE=BEDROOM X=[0,1] Y=[0,1]",
  "ROOM NAME=Hall TYPE=CIRCULATION X=[1,2] Y=[0,1]",
  "ROOM NAME=Bath TYPE=BATHROOM X=[2,3] Y=[0,1]",
  "ROOM NAME=Kitchen TYPE=KITCHEN X=[2,3] Y=[1,2]",
  "DOOR WALL=Hall_BOTTOM OFFSET=100mm WIDTH=1m",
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
  "GROUP NAME=Outside PICK=ANY",
  "TERRACE NAME=Porch X=[1,2] Y=[Front,0] OPTION=Porch GROUP=Outside",
  ""
].join("\n");

// The split house as a PlanDL 1.0 plan, JSON, and the porch as a JSON Merge Patch to it.
export const SPLIT_HOUSE_JSON = "{\n  \"version\":\"1.0\",\n  \"building:House\":{\n    \"grid\":{\"lines_x\":[\"4.1m\",\"5.4m\",\"7.2m\"],\"lines_y\":[\"3m\",\"7m\"]},\n    \"gridline:Split\":{\"x\":\"2.5m\"},\n    \"group:Layout\":{\n      \"note\":\"The living room: one open room, or a study split off at the named line Split.\",\n      \"label\":\"Living room\"\n    },\n    \"room:Bedroom\":{\n      \"type\":\"bedroom\",\n      \"x\":[0,1],\n      \"y\":[0,1],\n      \"window:1\":{\"wall\":\"bottom\",\"offset\":\"2.3m\",\"width\":\"1m\"},\n      \"bed:1\":{\"wall\":\"left\",\"offset\":\"650mm\",\"width\":\"1.6m\",\"nightstands\":\"both\"},\n      \"wardrobe:1\":{\"wall\":\"right\",\"offset\":\"0mm\",\"width\":\"1.6m\"}\n    },\n    \"room:Hall\":{\"type\":\"circulation\",\"x\":[1,2],\"y\":[0,1]},\n    \"room:Bath\":{\n      \"type\":\"bathroom\",\n      \"x\":[2,3],\n      \"y\":[0,1],\n      \"shower:1\":{\"wall\":\"top\",\"offset\":\"0mm\",\"width\":\"900mm\"},\n      \"sink:1\":{\"wall\":\"right\",\"offset\":\"1.2m\",\"width\":\"600mm\"},\n      \"toilet:1\":{\"wall\":\"right\",\"offset\":\"300mm\",\"width\":\"500mm\"}\n    },\n    \"room:Kitchen\":{\n      \"type\":\"kitchen\",\n      \"x\":[2,3],\n      \"y\":[1,2],\n      \"window:1\":{\"wall\":\"right\",\"offset\":\"1m\",\"width\":\"1m\"},\n      \"sink:1\":{\"wall\":\"top\",\"offset\":\"0mm\",\"width\":\"800mm\"},\n      \"oven:1\":{\"wall\":\"top\",\"offset\":\"800mm\",\"width\":\"600mm\"},\n      \"fridge:1\":{\"wall\":\"right\",\"offset\":\"0mm\",\"width\":\"600mm\"}\n    },\n    \"room:Living:Layout:Open\":{\n      \"type\":\"living\",\n      \"x\":[0,2],\n      \"y\":[1,2],\n      \"window:1\":{\"wall\":\"top\",\"offset\":\"1.5m\",\"width\":\"2m\"},\n      \"sofa:1\":{\"wall\":\"left\",\"offset\":\"200mm\",\"padding\":\"100mm\",\"width\":\"2.2m\"}\n    },\n    \"room:Living:Layout:Study\":{\n      \"type\":\"living\",\n      \"x\":[\"Split\",2],\n      \"y\":[1,2],\n      \"window:1\":{\"wall\":\"top\",\"offset\":\"600mm\",\"width\":\"1.4m\"},\n      \"sofa:1\":{\"wall\":\"top\",\"offset\":\"100mm\",\"padding\":\"100mm\",\"width\":\"1.8m\"}\n    },\n    \"room:Study:Layout:Study\":{\n      \"type\":\"office\",\n      \"x\":[0,\"Split\"],\n      \"y\":[1,2],\n      \"window:1\":{\"wall\":\"top\",\"offset\":\"700mm\",\"width\":\"1.2m\"},\n      \"desk:1\":{\"wall\":\"left\",\"offset\":\"500mm\",\"width\":\"1.2m\"}\n    },\n    \"door:outside-Hall\":{\"between\":[\"outside\",\"Hall\"],\"side\":\"bottom\",\"width\":\"1m\",\"at\":\"center\"},\n    \"door:Hall-Bedroom\":{\"between\":[\"Hall\",\"Bedroom\"],\"width\":\"800mm\",\"at\":\"end\"},\n    \"door:Hall-Bath\":{\"between\":[\"Hall\",\"Bath\"],\"width\":\"800mm\"},\n    \"door:Living-Study:Layout:Study\":{\"between\":[\"Living\",\"Study\"],\"width\":\"800mm\",\"at\":\"start\"},\n    \"opening:Hall-Living\":{\"between\":[\"Hall\",\"Living\"],\"width\":\"1m\",\"at\":\"center\"},\n    \"opening:Living-Kitchen\":{\"between\":[\"Living\",\"Kitchen\"],\"width\":\"1.2m\",\"at\":\"start\"},\n    \"tv_stand:1\":{\"wall\":\"Living.right\",\"offset\":\"1.4m\",\"width\":\"1.4m\"}\n  }\n}\n";
export const PORCH_PATCH = "{\n  \"building:House\":{\n    \"gridline:Front\":{\"y\":\"-1.2m\"},\n    \"group:Outside\":{\"pick\":\"any\"},\n    \"room:Hall\":{\n      \"door:1\":{\"wall\":\"bottom\",\"offset\":\"100mm\",\"width\":\"1m\"}\n    },\n    \"terrace:Porch:Outside:Porch\":{\"x\":[1,2],\"y\":[\"Front\",0]},\n    \"door:outside-Hall\":null\n  }\n}\n";
