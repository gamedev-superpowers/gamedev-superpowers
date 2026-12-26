# Composition and focal points

Also called: composition, focal point, leading lines, framing, contrast, squint test, wayfinding, center of interest, saliency.

Make the goal the first thing the eye finds, before you reach for an arrow. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/composition-and-focal-point/

## Symptoms

- players walk past the objective
- players go the wrong way at a fork
- every corner of the scene competes for attention
- the level needs an arrow to be understood
- nothing stands out
- eye wanders

## Use it when

When playtesters miss an exit, an objective or a pickup that is in plain view, or when you are about to add an arrow or a quest marker. Also at every entrance to a new space, because that first view is the one you control best. Fix the layout first: composition cannot rescue a goal that is behind a wall.

## Not when

Do not compose around a single screenshot angle when the camera is free. Exploration and hidden-object play may want several competing points. Composition does not replace a readable layout, and a marker is still right as an accessibility option or when the player must find a moving or changing goal.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Contrast on the target: value first, then warm against cool.
- Contrast on competitors: removing it is often cheaper than adding more to the target.
- Framing and blocking: geometry that hides other views.
- Leading lines: paths, edges, cables and gazes that end on the target.
- Motion and sound: the strongest way to turn a player who is looking elsewhere.
- Camera: spawn facing, field of view and height decide what is in the frame at all.
- Layout: no picture fixes a route that is hidden or contradicts itself.

## Targets and checks

Blur or shrink a screenshot from each chosen position and ask someone who has not seen the level what they notice first; it should be the stated target. Repeat from a step to each side. In a playtest, log time from entering the space to moving towards the target, and every wrong turn. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

For each entrance, lookout and fork, state in one line what the player should notice first. Build the view from gameplay camera height and field of view. Give that target the strongest light-dark contrast in the frame, then add only the cues it still needs: a warm or cool accent against the opposite temperature, motion, leading lines (paths, cables, pipes, roof edges, characters' gaze) or a frame that hides competing views. Lower contrast and detail on whatever competes before adding anything to the target. Try these before adding an arrow or a marker, then watch a new player.

- **Unity:** Judge from a Camera set to the gameplay Field of view. Light the target with a Spot or Point Light, and review values with a Volume whose Color Adjustments saturation is at -100. Block competing views with geometry before adding UI.
- **Unreal:** Pilot a Cine Camera Actor or the game camera at the entrance, light the target with a Spot or Rect Light, and use Exponential Height Fog to push competing distant shapes back. A Post Process Material that outputs luminance gives a value check.
- **Godot:** Preview from a Camera3D with the gameplay fov, light the target with a SpotLight3D, and set Environment adjustment_saturation to 0 (with adjustment_enabled) for the value check.

## Traps

Lighting everything that matters, so nothing stands out. Composing one screenshot and never walking the route. Leading lines that end at a wall. Putting the brightest, busiest prop next to the objective. Relying on color alone. Dismissing the tester who walked the wrong way as careless. Putting the subject in the center and assuming that is enough. Decorating the edges with bright details.

## In VR

Framing cannot force where a head turns. Put the cue where the player already faces on arrival, use motion or sound to turn them, and test in the headset.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Invisible Intuition: Blockmesh and Lighting Tips to Guide Players](http://davidshaver.net/DShaver_Invisible_Intuition_DirectorsCut.pdf) (David Shaver, 2018). Leading lines, pinching, framing and breadcrumbs, each shown in shipped Naughty Dog levels and in blockmesh.
- [Level Design Workshop: Invisible Intuition](https://www.gdcvault.com/play/1025179/Level-Design-Workshop-Invisible-Intuition) (David Shaver, Robert Yang, GDC 2018). The talk that pairs layout and lighting as ways to guide players without telling them.
- [The Level Design Book: Wayfinding](https://book.leveldesignbook.com/process/blockout/wayfinding) (The Level Design Book). What players actually look at, which landmarks and framing help them, and why it has to be playtested.
- [Composition in Level Design](https://www.gamedeveloper.com/design/composition-in-level-design) (Mateusz Piaskiewicz, blog post). Painting ideas carried into levels: foreground and background layers, a dominant element, balance and leading lines.
- [Framed Ink](https://designstudiopress.com/products/framed-ink) (Marcos Mateu-Mestre, 2010). Drawn examples of composing single images that tell a story, from a layout artist.
- [Eye guidance in natural vision: Reinterpreting salience](https://doi.org/10.1167/11.5.5) (Benjamin W. Tatler, Mary M. Hayhoe, Michael F. Land, Dana H. Ballard, 2011). The limit of composition: once someone has a task, the task steers the eye more than the picture does.
- [Art and Visual Perception](https://openlibrary.org/works/OL980214W) (Rudolf Arnheim, 1954). Visual weight and forces in a frame.
- [Visual Hierarchy in UX](https://www.nngroup.com/articles/visual-hierarchy-ux-definition/) (Nielsen Norman Group). The same idea for interfaces.

Shipped games:

- **Forza Motorsport 7**: Turn 10 ranked screen areas by where drivers look, put detail on corners and a few key views, kept texture values in a realistic range and dropped objects the track camera never saw or that were only a few pixels wide. [Art Direct for 100 MPH: Balancing Visuals with Performance for Forza Motorsport](https://www.youtube.com/watch?v=COqSiGFnK50)
