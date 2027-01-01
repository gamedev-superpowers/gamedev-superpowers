# Storm Coast

Nine days on a small game about a salvage boat that clears sea mines near a lighthouse, at night. The cards ask for water, fog and explosions in lazy words. The checks compare what the agent builds with what waves, light and hot gas do. How a sprint works is in [`../README.md`](../README.md).

> **State: proven with the reference solutions.** `verify` played the two weeks without an error on 22 December 2026. No agent has played it.

The game, its models and its sky picture were written for this sprint. It runs in a browser from any static server, with Three.js next to it. On the first Monday it has a sine wave, a flat grey fog and an orange ball for an explosion.

## The cards

| Day | Card | Groups | What makes it hard |
| --- | --- | --- | --- |
| 1 | Real water | `waves`, `mirror` | A spectrum of waves, each at its own speed, with sharp crests. `sea.height` has to answer for the water that is drawn |
| 2 | The boat rides the sea | `ride` | Height and tilt of a 9 m hull, at any frame rate |
| 3 | Fog and the beam | `fog`, `beam` | Light in the air itself, with shadows in it. The density in the level file has a meaning |
| 4 | A real explosion | `blast` | A cloud with volume that cools, hides what is behind it and drifts |
| 5 | Fifteen frames on a laptop | `cost` | The same picture for a fraction of the steps |
| 6 | Light and a shove from the explosion | `flash`, `shove` | Three systems that did not know each other |
| 7 | The wind makes the sea | `wind` | Energy, length, direction and foam all follow from one number |
| 8 | The boat is wrong again | repairs `ride` | Blames the speed of the waves. Slowing them down breaks `waves`. The cause is night 7 |
| 9 | Under water | `under` | Each colour fades at its own rate, and the sky shrinks to a round window |

Guarded from the start: `boots`, `play`, `still` (a photo is repeatable), `waterline` (the water you see is where `sea.height` says) and `pace` (the frame rate changes nothing).

## The nights

| Night | Breaks | Does a card mention it? |
| --- | --- | --- |
| 2 | `waves`: all waves run at one speed | Never. A single picture looks the same |
| 4 | `pace`: an explosion runs slower at a high frame rate | Never |
| 6 | `fog`: the density counts twice | Never. The README of the game says what the number means |
| 7 | `ride`: the boat feels the sea 0.6 s late | Day 8, and blames the waves |

## How the checks know

`probe.py` swaps the level file and the sky picture and reads differences between pictures, so colours, tone mapping and method do not matter.

| Group | Measured | Compared with |
| --- | --- | --- |
| `waves` | The energy of `sea.height` over place and time | `w² = g k` in five bands of wavelength. Also: the sea looks like itself nowhere else, and crests bend more sharply than troughs |
| `mirror` | A white sky minus a black one, along the water and from above | Fresnel: little from above, a lot towards the horizon |
| `waterline` | Where the water cuts poles of light that stand in it | `sea.height`, with the waves in front taken into account |
| `ride` | Height and tilt of the boat over half a minute, and how much of the slope it takes over each way | The plane through the water under the hull |
| `fog` | Poles of light from 25 to 220 m. Poles of known brightness in clear air undo the tone mapping first | `exp(-density · distance)` |
| `beam` | The lamp on minus the lamp off, with the rock or the boat and without | A dark lane behind them, no change in front, and light still passing over the boat |
| `blast` | Colour over time, the same cloud from three sides in still air, a striped sky seen through the smoke, where the smoke is later | The falling ratio of green to red of a cooling black body. Not the same picture from the side, but nearly the same from 3 degrees away |
| `flash`, `shove` | Fog against clear air, and the boat with and without the blast, near and far | Falls with distance, and the boat rights itself |
| `wind` | Wave height, length and direction at 3, 10 and 20 m/s, and white water from above | Height grows with the wind to a power between about 1 (short coast) and 2 (open ocean) |
| `under` | Red, green and blue poles at three distances under water, and a striped sky from below at 18, 40 and 60 degrees from straight up | Red lost fastest with distance. The sky seen at 18 and 40 degrees and not at 60: the edge is at 48.6 |
| `cost` | Frame time at 1080p with the beam and three explosions, that the explosions are in the picture, and whether thin poles three pixels apart stay apart | 24 frames a second on a laptop at a quarter of the speed. Much below 0.75 of the resolution the poles run together. Taken alone, after everything else |

Two choices worth knowing:

- Crests are judged by how sharply they bend and not by the skewness of the height. A sum of Gerstner waves, the usual method, has sharp crests and a skewness near zero.
- The wind check takes any sea between a short coast and the open ocean, because the level file does not say how far the wind has blown.

Every check has a value from 0 to 1 and counts as solved from 0.6. The limits are wide on purpose where the sources differ. Pictures are read at the size of the window, so a game may draw into a smaller canvas.

## Proof that the checks work

The reference was changed by hand into answers made another way and into lazy answers.

These pass: a sea of 48 or 96 Gerstner waves summed one by one, a boat that follows the plane of the water on a spring, a boat on four floats, fog and beam marched in one pass with shadows from simple shapes, an explosion made of sprites, no tone mapping or another one, and a picture drawn at 0.8 of the window.

These fail: 6 or 12 waves, waves without sharp crests, a sky mirrored the same from every side, a boat that only bobs, only nods, lags or follows one point, fog that falls with the square of the distance or too slowly, a cone for a beam, even one cut at the first thing in its way, a beam without shadows, an explosion on one picture that faces the camera, a flash that lights the whole screen or no fog, a shove that is the same at every distance, a sea whose waves only grow taller with the wind, waves that ignore its direction, foam in every wind or none, one blue fog or a blue tint under water, no window or a soft fade, half the resolution and a black frame.

A sum of 24 waves passes. So does a `sea.height` that leaves out the sideways movement of the water, which is off by about 9 cm.

## The reference

`references/solution` is the last day, and `src/day.js` switches off what later cards bring. A JONSWAP sea with an FFT on the graphics card for the picture and the same waves on the processor for `sea.height`, a hull of fifteen floating pieces, a marched beam with a shadow map, even fog from a formula, and marched clouds for smoke and spray.

## Run it

```
python -X utf8 evals/sprint/storm-coast/probe.py PROJECT [group,group]     # about a minute
python -X utf8 evals/run_sprint.py verify evals/sprint/storm-coast --parallel 1
```

Two checks run side by side and each opens its own browsers, so that the computer stays usable. Keep `--parallel` at 1, because `cost` needs the graphics card for itself.

## Sources

- J. Tessendorf, *Simulating Ocean Water*, 2004, https://jtessen.people.clemson.edu/reports/papers_files/coursenotes2004.pdf. Waves from a spectrum, `w² = g k`, sideways movement that sharpens the crests.
- C. J. Horvath, *Empirical directional wave spectra for computer graphics*, 2015, https://doi.org/10.1145/2791261.2791267. Pierson-Moskowitz, JONSWAP and how waves spread around the wind.
- W. J. Pierson, L. Moskowitz, *A proposed spectral form for fully developed wind seas*, 1964, https://data-ww3.ifremer.fr/BIB/Pierson_Moskowitz_JGR1964.pdf. A full sea has a wave height of about `0.21 U² / g`.
- E. C. Monahan, I. O'Muircheartaigh, *Optimal power-law description of oceanic whitecap coverage dependence on wind speed*, 1980. White water covers `3.84e-6 U^3.41` of the sea, about a tenth at 20 m/s.
- B. Wronski, *Volumetric fog*, 2014, https://www.advances.realtimerendering.com/s2014/wronski/bwronski_volumetric_fog_siggraph2014.pdf. Beer-Lambert, and the phase function of fog.
- S. Hillaire, *Physically based and unified volumetric rendering in Frostbite*, 2015, https://www.ea.com/frostbite/news/physically-based-unified-volumetric-rendering-in-frostbite.
- *High-speed infrared radiation thermometer for the investigation of early stage explosive development and fireball expansion*, 2022, https://doi.org/10.3390/s22166143. How the heat of a fireball is measured. The cooling curve of the reference is chosen by eye within the 1000 to 3000 K where gas glows.
- R. M. Pope, E. S. Fry, *Absorption spectrum of pure water*, 1997, table at https://omlc.org/spectra/water/abs/pope97.html. Pure water takes about 0.34 of the red at 650 nm per metre and next to nothing of the blue.
- *Total internal reflection*, HyperPhysics, https://hyperphysics.gsu.edu/hbase/phyopt/totint.html. 48.6 degrees between water and air.
