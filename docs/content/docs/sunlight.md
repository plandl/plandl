---
title: Sunlight
seoTitle: "Sunlight and insolation on a PlanDL floor plan"
description: "Set a place, which way north is, a day and a time, and see where direct sunlight reaches the floor through the windows of a PlanDL plan: as lit patches on the drawing and as light and shadows in the 3D view."
weight: 9
---

The **Sun** button beside **2D | 3D** under every plan on plandl.org opens a panel under the controls that shows where the sun shines into the house. Pick a place, say which way north is, and move the day and time sliders:

- On the **drawing**, the floor the sun reaches through windows and openings is shaded orange.
- In the [**3D view**](../3d-view/), the sun lights the model and casts its shadows, inside and out.

When the sun is below the horizon nothing is lit. The panel says so. In the 3D view the sky darkens through dusk into night, and the house lights come on: see [light and surfaces](../3d-view/#light-and-surfaces). The drawing shows only sunlight, so it shows no patches at night.

{{< plandl-view name="reference-house" alt="A single-storey house with three bedrooms, two bathrooms and an open living room" >}}

## The panel

| Control | What it sets |
|---|---|
| **Place** | A city from a short built-in list, or **Custom** for any latitude and longitude. The place is remembered on this site and shared by every plan. |
| **Latitude**, **Longitude** | Degrees, north and east positive. Typing one switches the place to Custom. |
| **North** | Which way north points on the drawing, in whole degrees clockwise from its top: 0 when the top of the drawing faces north, 90 when north is to the right, and any angle between. Type it, slide it, or drag one of the compasses. North belongs to the house, so it is remembered for each plan on this site; a plan you have not set starts at 0. |
| **Day** | From 1 January to 31 December. The panel opens on 21 March, the equinox, at 14:00, when windows facing the sun let light in, north or south of the equator. |
| **Time** | The place's standard time, in 10-minute steps. Daylight saving is not applied, so in summer the clock in many places reads an hour later. A custom place keeps the time of its meridian, one hour for every 15° of longitude. |

The line under the sliders gives the sun's height above the horizon and the direction it shines from.

While the panel is open, a compass shows where north is: on the drawing in its bottom-right corner, clear of the plan and the grid markers, and over the 3D view in its bottom-left corner, where it turns with the camera. A smaller one sits next to the North box. Drag any of them to turn north; the drawing itself never turns.

### Which way is north

PlanDL has no north. A room's sides are `TOP`, `BOTTOM`, `LEFT` and `RIGHT` as drawn, because a plan can be turned to suit its site: `plandl orient` and **Rotate** and **Mirror** in the viewers' **⋯** menu rewrite the source so that the wall named `_TOP` is always drawn at the top. North belongs to the site, not the plan, so it is set in the panel and measured on the drawing as it is shown. If you rotate a plan, north stays where you set it on the page.

## How it is worked out

**The sun's position** comes from the equations of NOAA's [Solar Calculator](https://gml.noaa.gov/grad/solcalc/calcdetails.html), which follow Jean Meeus's *Astronomical Algorithms*, with NOAA's correction for refraction near the horizon. They are good to about a hundredth of a degree for the years 1800–2100. The tests check them against the worked example of NREL's Solar Position Algorithm: Golden, Colorado, 17 October 2003, 12:30:30 local time, zenith 50.112°, azimuth 194.340°. They also check the declination against Meeus's example 25.a.

**The sunlit floor** on the drawing is cast through each window and doorless opening between a room and the outside or a terrace. Light has to pass both faces of the wall, so the patch is where the window's outer face and its inner face, cast onto the floor along the sun's rays, overlap. A deep wall therefore lets in a smaller patch. The patch is kept to the room the light falls into, and for a half room to its triangle; a window in a diagonal wall casts its light at the diagonal's slant. Windows run from the [sill to the head](../defaults/#heights), openings from the floor to their head, and doors are closed.

The drawing does not show shade from other parts of the building, such as an overhang, a storey above or a carport roof, or from furniture. Light that falls into a void or a stairwell is not drawn either. The 3D view shows all of these, because every solid in the model casts a shadow, including the storeys you have cut away.
