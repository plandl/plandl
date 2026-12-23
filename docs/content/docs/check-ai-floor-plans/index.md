---
title: How to check a floor plan an AI made
linkTitle: Check an AI floor plan
seoTitle: "How to check an AI floor plan really works"
description: "Is an AI-made floor plan livable? Write it as PlanDL and run plandl check: it finds rooms nobody can reach, blocked doors and furniture you can't use."
weight: 3
---

To check a floor plan that ChatGPT, Claude or another model made, write it out as a [PlanDL](../) plan, a small JSON format, and run `npx plandl check` on it. The checker reports every room nobody can reach, every door that hits furniture, every room without the window or fixtures it needs, and every piece of furniture without the floor it takes to use it. Each message gives the numbers that fix it, so you can paste them back to the model. The command is free and needs no account, and the [editor on the front page](../../#try-plandl) runs the same check with nothing to install.

Asking the model to check its own plan is not enough, as the plan below shows.

## What to look for

These are the faults a plan can have while looking right. You can go through them by eye; `plandl check` goes through all of them and names each one with a code.

| Ask of the plan | Rule of thumb | What `check` reports |
|---|---|---|
| Can you walk into every room from the front door? | Every room has a door; no room is reached only through a bathroom, and no bedroom only through a kitchen or another bedroom | `UNREACHABLE_ROOM`, `ACCESS_THROUGH_ROOM`, `NO_ENTRANCE` |
| Does every door open? | Nothing stands where the leaf swings, and 800 mm is free on each side of the doorway | `FURNITURE_IN_DOOR_SWING`, `DOOR_SWINGS_COLLIDE`, `CLEARANCE_BLOCKED` |
| Does every living room, bedroom and kitchen have a window? | The window is in an outer wall, not between two rooms | `NO_WINDOW`, `WINDOW_IN_INNER_WALL` |
| Can you use the kitchen? | 1000 mm of free floor in front of the units and appliances | `CLEARANCE_BLOCKED`, `CLEARANCE_INTO_WALL` |
| Can you sit at the table? | 1100 mm on each side with chairs, 700 mm on a side without | `CLEARANCE_BLOCKED`, `CLEARANCE_INTO_WALL` |
| Can you get into bed? | 600 mm at the foot and on both sides of a double bed | `CLEARANCE_BLOCKED`, `CLEARANCE_INTO_WALL` |
| Does each room have what it is for? | A kitchen has a sink, a cooker and a fridge; a bathroom has a basin, and a bath or shower; a bedroom has a bed | `MISSING_FIXTURE` |
| Are the rooms big enough? | Each type of room has a least area and width: 7.5 m² and 2.15 m for a bedroom, and advice below 11.5 m² with a double bed | `ROOM_TOO_SMALL`, `BEDROOM_SMALL_FOR_BED` |
| Is too much of it hall? | Halls and stairs take 10–15% of a typical home | `CIRCULATION_SHARE`, over 20% |

[Checks](../checks/) lists every error and warning, and [Defaults](../defaults/#clearances) the free floor each piece of furniture needs.

## A plan that looks right

On 15 December 2026 we asked Claude Haiku for a two-bedroom flat of about 70 m², with every room, door, window and piece of furniture given by position and size. We did not mention PlanDL. The answer was a set of neat tables, and it ended with four checks of the model's own: the room areas add up to 70 m², every door is on a wall its two rooms share, every window is on an outer wall, and the armchair is clear of the living room door.

All four are true. This is the plan drawn, with the floor each thing needs shaded, and it has 6 warnings:

<img src="before.svg" alt="The flat as Claude Haiku designed it: the desk's chair overlaps the single bed, the bathroom door hits the bath, and the dining table stands between the kitchen units and the opening to the living room" width="1200" height="893">

```text
flat.plandl.json: valid, 6 warnings in 5 places
flat.plandl.json:21:7: warning FURNITURE_IN_DOOR_SWING at /plan:House/room:Bathroom/bathtub: The bathtub in Bathroom is in the way of the door between Bathroom and Hall as it opens. The door sweeps 700 mm into Bathroom. Move one of them.
flat.plandl.json:22:7: warning CLEARANCE_INTO_WALL at /plan:House/room:Bathroom/toilet: The toilet in Bathroom is too close to a side wall: it needs a space 800 mm wide in front of it, and the wall cuts 100 mm off it. Make "offset" at most 1700 mm.
flat.plandl.json:38:7: warning CLEARANCE_BLOCKED at /plan:House/room:Kitchen/table: The table in Kitchen stands 350 mm in front of the opening between Kitchen and Living room. Keep 800 mm free there to walk through.
flat.plandl.json:38:7: warning CLEARANCE_BLOCKED at /plan:House/room:Kitchen/table: The table in Kitchen is 450 mm from the front of the cabinet (/plan:House/room:Kitchen/cabinet:1) and the sink. Keep 1000 mm free in front of them to open them and work there.
flat.plandl.json:48:7: warning FURNITURE_OVERLAP at /plan:House/room:Bedroom2/desk: A chair at the desk in Bedroom 2 overlaps the bed by 450 x 50 mm. Move one of them.
flat.plandl.json:65:7: warning CLEARANCE_BLOCKED at /plan:House/room:Living/sofa: The sofa in Living room is 300 mm from the front of the armchair. Keep 600 mm free there for legs and to stand up. Move the armchair: "offset":100.
```

In plain words:

- **Bedroom 2.** The desk's chair is in the bed. Nobody can sit at the desk.
- **Bathroom.** The door hits the bath before it is fully open, and the toilet is too close to the wall beside it.
- **Kitchen.** The dining table stands in the way in from the living room, and its chairs take the floor in front of the sink.
- **Living room.** The sofa is slightly in the way of the armchair.

The rooms themselves are fine: each can be reached, and each that needs a window has one. The faults are all in how the furniture and the doors share the floor, which a table of positions does not show.

## Check a plan of your own

You can do this in the browser: paste the plan's JSON over the one in the [editor on the front page](../../#try-plandl), and copy the messages under the drawing back to the model. Nothing to install. The commands below run the same check from a terminal. They need [Node.js](https://nodejs.org/) 20 or newer, and `npx -y` runs the [`plandl` package](https://www.npmjs.com/package/plandl) without installing it.

### 1. Get the plan as PlanDL

Save the language and its guide to a file, and give it to the model with the plan, whether that is a list of rooms, a description or a picture:

```sh
npx -y plandl spec --all > plandl.txt
```

```text
The PlanDL specification and guide are attached. Write the floor plan below in PlanDL. Copy it exactly: every room, door, window and piece of furniture at the position and size it gives, without correcting or leaving out anything. Reply with the plan's JSON only.
```

Save the answer as `flat.plandl.json` and compare it with the original before you go on, since the check is only as good as the copy. Models do slip here: with this request, two models copied our flat's rooms, doors and windows correctly, and both left out the kitchen sink and the hob.

For a picture, the editor on [plandl.com](https://plandl.com/) can import it for you. [Which model reads a floor plan best?](../../blog/vision-models/) compares 36 models at the job.

### 2. Run the check

```sh
npx -y plandl check flat.plandl.json --strict
```

Exit code `0` means no errors and no warnings. To see the problems on the drawing, run `npx -y plandl png flat.plandl.json --issues`, which [marks each warning in red](../../blog/marked-warnings/) with its number in the list. Add `--clearances` to shade the floor that each piece of furniture, door and window needs.

### 3. Send the messages back

Paste the whole output into the chat and ask for the corrected plan:

```text
plandl check --strict says:

(the output)

Fix the plan and reply with the whole corrected JSON only.
```

For a long plan, ask for the change alone instead, a [JSON Merge Patch](../changes/), the part of the plan that changes with `null` for what goes: `Reply with a JSON Merge Patch only.` Save it as `patch.json`; then `npx -y plandl apply flat.plandl.json patch.json --write` applies it, and leaves the plan as it was if the change has an error.

Repeat steps 2 and 3 until the check is clean. An agent that can run commands does this by itself with the [PlanDL skill](../ai-agents/), and one that can use MCP tools has the same check as `check_plan` on the server at `https://plandl.com/mcp`.

### 4. Compare it with what you asked for

A clean check means the plan works, not that it is still your plan. Look at the drawing and at what the model changed.

## The plan after three rounds

Haiku got our flat from 11 warnings (that day's checker counted more than today's 6) to 2, then 1, then none. The bathroom door moved away from the bath, the desk moved to the window wall, and the armchair went into the corner:

{{< plandl-view name="ai-checked-flat" source=true clearances=true alt="The same flat after three rounds of corrections: the desk stands by the window with its chair free, the bathroom door opens clear of the bath, and the kitchen floor is empty" >}}

It also took out the dining table. A comment in its first answer said why, that the kitchen has no room for it, but the comment was gone from the final plan, and `check` does not ask for a table in a kitchen. When we asked for the table back, the next plan that passed had a round table in the living room, but no armchair, and a sofa facing the table instead of the television. That is the point to stop and decide for yourself: the flat is too small for everything on the list.

## What it does not check

- It does not judge taste, the view, or whether the rooms are the ones you asked for.
- It checks that the floor each thing needs is free, but does not trace a route through a furnished room.
- It is not a building code or a structural check. Its sizes are common guidance, from the sources listed under [Defaults](../defaults/#clearances).

## How we ran this

The requests went through `claude -p` with every tool off, so the model could only answer in text. Each ran once, so this is an example, not a benchmark. We wrote the plan out in PlanDL ourselves ([the plan](before.plandl.json)), starting from Claude Sonnet's copy, with these changes: Haiku ignored the thickness of the walls, which left the wardrobe in bedroom 1 and one kitchen run 100 mm too long for their walls, so the wardrobe moved and the run is shorter; the bedside tables stand right beside the bed; the sink and cooker are placed where the tables only say which worktop they are in; and the coffee table is left out, because PlanDL has no such piece.

To have a model write the plan in PlanDL from the start, which gives it the rules before it draws, see [How to get ChatGPT or Claude to draw a floor plan that works](../chatgpt-claude-floor-plans/).
