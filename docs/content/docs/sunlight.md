---
title: Sunlight
seoTitle: "Sunlight and insolation on a PlanDL floor plan"
description: "Sunlight on a PlanDL floor plan: set a place, north, a day and a time, and see where the sun reaches the floor through windows, on the drawing and in 3D."
weight: 9
---

The **Sun** button beside **2D | 3D** under every plan on plandl.org opens a timeline under the controls that shows where the sun shines into the house. Pick a place, say which way north is, choose a day, and drag through the hours or press **▶** to watch the light cross the rooms:

- On the **drawing**, the floor the sun reaches through windows and openings is shaded orange.
- In the [**3D view**](../3d-view/), the sun lights the model and casts its shadows, inside and out, and the garden shows the [season](../3d-view/#seasons) of the day and the place: snow and bare trees in winter, blossom in spring, red and yellow leaves in autumn.

When the sun is below the horizon nothing is lit. The timeline says so. In the 3D view the sky darkens through dusk into night, and the house lights come on: see [light and surfaces](../3d-view/#light-and-surfaces). The drawing shows only sunlight, so it shows no patches at night.

{{< plandl-view name="three-bedroom-house" alt="A single-storey house with three bedrooms, two bathrooms and an open living room, on a plot with a terrace and a garden" >}}

## The timeline

One line holds, from left to right:

| Control | What it does |
|---|---|
| **▶** | Plays the day from deep night to deep night, then stops: from a quarter of an hour before the sun climbs past 12° below the horizon, through dawn, the day and dusk, to a quarter of an hour after it sinks below 12° again, so the sky and the house lights change in the 3D view as the sunlight crosses the rooms. Where the sun never sinks that far, as on a northern summer night, it starts and ends at the darkest moment. Twelve hours of daylight take about eight seconds. **❚❚** pauses it, and **▶** goes on from there. Its tooltip gives the times. Under the midnight sun, and in the polar night, when only twilight comes at noon, it plays the whole day. |
| **Day** | The chip with the date and the season at the place, such as **21 Mar · Spring**, opens the day: a slider from 1 January to 31 December, buttons for the equinoxes and solstices, 21 March, 21 June, 23 September and 21 December, and a button for the middle of each season, **Jan**, **Apr**, **Jul** and **Oct**, each with its season at the place. A line between them names the season the 3D view shows there, and whether snow lies. The timeline opens on 21 March, the equinox, at 14:00, when windows facing the sun let light in, north or south of the equator. |
| **Time** | Drag through the day in 5-minute steps. The light band on the track runs from sunrise to sunset. Times are the place's standard time: daylight saving is not applied, so in summer the clock in many places reads an hour later. A custom place keeps the time of its meridian, one hour for every 15° of longitude. |
| **Clock** | The time, and under it the sun's height above the horizon and the direction it shines from, such as **34° SW**; **sunrise**, **sunset** or **night** when it is at or below the horizon. |
| **Place and north** | The chip with the place and north, such as **London · N 0°**, opens them: |

- **Place**: a city from a short built-in list, or **Custom** for any latitude and longitude. The place is remembered on this site and shared by every plan.
- **Latitude**, **Longitude**: degrees, north and east positive. Typing one switches the place to Custom.
- **North**: which way north points on the drawing, in whole degrees clockwise from its top: 0 when the top of the drawing faces north, 90 when north is to the right, and any angle between. Type it, slide it, or drag one of the compasses. North belongs to the house, so it is remembered for each plan on this site; a plan you have not set starts at 0.

Only one of the two chips is open at a time; **Esc** or a click elsewhere closes it. On a phone the timeline takes two lines, with the chips under the track.

While the timeline is open, a compass shows where north is: on the drawing in its bottom-right corner, clear of the plan and the grid's labels, and over the 3D view in its bottom-left corner, where it turns with the camera. A smaller one sits next to North under the place chip. Drag any of them to turn north; the drawing itself never turns.

### Which way is north

PlanDL has no north. A room's sides are `TOP`, `BOTTOM`, `LEFT` and `RIGHT` as drawn, because a plan can be turned to suit its site: `plandl orient` and **Rotate** and **Mirror** in the viewers' **⋯** menu rewrite the source so that the wall named `_TOP` is always drawn at the top. North belongs to the site, not the plan, so it is set in the timeline and measured on the drawing as it is shown. If you rotate a plan, north stays where you set it on the page.

## How it is worked out

**The sun's position** comes from the equations of NOAA's [Solar Calculator](https://gml.noaa.gov/grad/solcalc/calcdetails.html), which follow Jean Meeus's *Astronomical Algorithms*, with NOAA's correction for refraction near the horizon. They are good to about a hundredth of a degree for the years 1800–2100. The tests check them against the worked example of NREL's Solar Position Algorithm: Golden, Colorado, 17 October 2003, 12:30:30 local time, zenith 50.112°, azimuth 194.340°. They also check the declination against Meeus's example 25.a.

**The sunlit floor** on the drawing is cast through each window and doorless opening between a room and the outside or a terrace. Light has to pass both faces of the wall, so the patch is where the window's outer face and its inner face, cast onto the floor along the sun's rays, overlap. A deep wall therefore lets in a smaller patch. The patch is kept to the room the light falls into, and for a half room to its triangle; a window in a diagonal wall casts its light at the diagonal's slant. Windows run from the [sill to the head](../defaults/#heights), openings from the floor to their head, and doors are closed.

The drawing does not show shade from other parts of the building, such as the roof's eaves, an overhang, a storey above or a carport roof, or from furniture. Light that falls into a void or a stairwell is not drawn either. The 3D view shows all of these, because every solid in the model casts a shadow, including the storeys you have cut away.
