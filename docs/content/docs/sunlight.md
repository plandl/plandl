---
title: Sunlight
seoTitle: "Sunlight and insolation on a PlanDL floor plan"
description: "Sunlight on a PlanDL floor plan: set a place, north, a day and a time, and see where the sun reaches the floor through windows, on the drawing and in 3D."
weight: 9
---

The **Sun** button under every plan on plandl.org opens a timeline that shows where the sun shines into the house. Pick a place, say which way north is, choose a day, and slide through the hours or press **▶** to watch the light cross the rooms:

- On the **drawing**, the floor the sun reaches through windows and openings is shaded orange.
- In the [**3D view**](../3d-view/), the sun lights the model and casts its shadows, inside and out, and the garden shows the [season](../3d-view/#seasons) of the day and the place: snow and bare trees in winter, blossom in spring, red and yellow leaves in autumn.

When the sun is below the horizon nothing is lit. The timeline says so. In the 3D view the sky darkens through dusk into night, and the house lights come on: see [light and surfaces](../3d-view/#light-and-surfaces). The drawing shows only sunlight, so it shows no patches at night.

{{< plandl-view name="three-bedroom-house" alt="A single-storey house with three bedrooms, two bathrooms and an open living room, on a plot with a terrace and a garden" >}}

## The timeline

It has one slider, for the date or for the time, whichever button beside it is pressed:

| Control | What it does |
|---|---|
| **▶** | Moves the slider that shows. With **Time** pressed it plays the day from deep night to deep night, then stops: from a quarter of an hour before the sun climbs past 12° below the horizon, through dawn, the day and dusk, to a quarter of an hour after it sinks below 12° again, so the sky and the house lights change in the 3D view as the sunlight crosses the rooms. Where the sun never sinks that far, as on a northern summer night, it starts and ends at the darkest moment. Twelve hours of daylight take about eight seconds. **❚❚** pauses it, and **▶** goes on from there. Its tooltip gives the times. Under the midnight sun, and in the polar night, when only twilight comes at noon, it plays the whole day.<br><br>With **Date** pressed it plays the year, from 1 January to 31 December in 16 seconds, and the time stays as it is, by night too: the sun climbs and sinks with the months, and in the 3D view the garden goes through its seasons. Only after the day has played to its night, if the sun is down at that time all year, does it play at 14:00. |
| **Date** | The date and, under it, the season at the place, such as **21 Mar** and **Spring**. Press it and the slider runs from 1 January to 31 December, coloured by the seasons there: blue for winter, light green for spring, green for summer, orange for autumn, and where there are two, the wet and the dry season. The [3D view](../3d-view/#seasons) shows the season under the thumb. The timeline opens on 21 March, the equinox, when windows facing the sun let light in, north or south of the equator. |
| **Time** | The time and, under it, the sun's height above the horizon and the direction it shines from, such as **14:00** and **34° SW**; **sunrise**, **sunset** or **night** when it is at or below the horizon. Press it and the slider runs through the day in 5-minute steps, its light band from sunrise to sunset. Times are the place's standard time: daylight saving is not applied, so in summer the clock in many places reads an hour later. A custom place keeps the time of its meridian, one hour for every 15° of longitude. |
| **Place and north** | The chip with the place and north, such as **London · N 0°**, opens them: |

- **Place**: a city from a short built-in list, or **Custom** for any latitude and longitude. The place is remembered on this site and shared by every plan.
- **Latitude**, **Longitude**: degrees, north and east positive. Typing one switches the place to Custom.
- **North**: which way north points on the drawing, in whole degrees clockwise from its top: 0 when the top of the drawing faces north, 90 when north is to the right, and any angle between. Type it, slide it, or [pull it out of the compass](#setting-north). North belongs to the land, so it is remembered for each plan on this site; a plan you have not set starts at 0. A [plot](../language/#the-plot-and-its-fence) with `"north"` fixes it: the field shows the plot's north, greyed, and the compass cannot be pulled.

With the slider focused, the arrow keys go a day or 5 minutes at a time. On a phone the slider has a line of its own, with the date, the time and the place under it. In full screen the timeline opens above the bar of controls.

### Setting north

While the timeline is open, a compass stands at the bottom right of the plan. On the drawing it shows where north is, and over the 3D view it turns with the camera: straight up is the way you are looking.

Press the compass and pull. An arrow follows the pointer with the angle beside its tip, such as **North 318°**, and the light moves as you turn it. Pull further out to aim more finely: close to the compass a small move is many degrees, far from it less than one. The angle goes in whole degrees and is held lightly at 0, 90, 180 and 270. Let go to keep it, or press <kbd>Esc</kbd> before that to put the old one back. A click alone changes nothing.

From the keyboard, focus the compass: the arrow keys turn north 1° at a time, and 15° with <kbd>Shift</kbd>. The drawing itself never turns. On a plot with `"north"` the compass only shows north: it is the land's, and changes with the plot.

### Which way is north

A plan has no north. A room's sides are `top`, `bottom`, `left` and `right` as drawn, because a plan can be turned to suit its site: `plandl orient` and **Rotate** and **Mirror** in the viewers' **⋯** menu rewrite the source so that the wall named `top` is always drawn at the top, and a building on a plot turns with its `rotate` and `mirror`. North belongs to the land, not the plan. A [plot](../language/#the-plot-and-its-fence) is bound to the compass by its `"north"`, in degrees clockwise from the top of the drawing, the same angle as the timeline's: `"north":160` on `"plot:Garden"` puts north 160° round from the top, and the viewers take the sun's path from it, with the timeline's north fixed. For a plan alone, or a plot without `"north"`, north is set in the timeline and measured on the drawing as it is shown. If you rotate a plan, north stays where you set it on the page.

## How it is worked out

**The sun's position** comes from the equations of NOAA's [Solar Calculator](https://gml.noaa.gov/grad/solcalc/calcdetails.html), which follow Jean Meeus's *Astronomical Algorithms*, with NOAA's correction for refraction near the horizon. They are good to about a hundredth of a degree for the years 1800–2100. The tests check them against the worked example of NREL's Solar Position Algorithm: Golden, Colorado, 17 October 2003, 12:30:30 local time, zenith 50.112°, azimuth 194.340°. They also check the declination against Meeus's example 25.a.

**The sunlit floor** on the drawing is cast through each window and doorless opening between a room and the outside or a terrace. Light has to pass both faces of the wall, so the patch is where the window's outer face and its inner face, cast onto the floor along the sun's rays, overlap. A deep wall therefore lets in a smaller patch. The patch is kept to the room the light falls into, and for a half room to its triangle; a window in a diagonal wall casts its light at the diagonal's slant. Windows run from the [sill to the head](../defaults/#heights), openings from the floor to their head, and doors are closed.

The drawing does not show shade from other parts of the building, such as the roof's eaves, an overhang, a storey above or a carport roof, or from furniture. Light that falls into a void or a stairwell is not drawn either. The 3D view shows all of these, because every solid in the model casts a shadow, including the storeys you have cut away.
