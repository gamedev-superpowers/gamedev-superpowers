# Fitts's law and aim assist

Also called: Fitts law, Fitt's law, target size, aim assist, aim snapping, hit area, touch target size, button size, bullet magnetism, sticky aim, UI hit target, infinite screen edges.

Big, close targets are fast; small, far ones are slow. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/fitts-law/

## Symptoms

- players overshoot menu items with the stick
- misclicks on small UI buttons
- controller players cannot hit distant enemies
- aim assist feels like the game is playing itself
- mouse players complain about aim assist

## Use it when

Menus, HUD buttons, inventory grids, radial menus, touch controls, cursor-based UI on controllers, and aiming with sticks or motion controls. Also useful for estimating how hard a target is to hit when balancing.

## Not when

Don't tune for Fitts's law where there is no pointer: pure keyboard or gamepad focus navigation depends on neighbor order, not distance. Don't add aim assist to mouse play or to competitive and cross-play modes without asking, because it changes fairness. Turn-based games with big buttons usually need nothing. Enlarging an enemy's hit area changes difficulty, so check that it still looks fair.

## Targets and checks

Write a test that walks the UI tree and prints every interactive control whose hit rectangle is under 44 pt (touch), 2 degrees of visual angle (VR direct touch) or 1 degree (VR hand ray); the list should be empty. Add a debug overlay that draws the real hit rectangles. For aim assist, run a scripted gamepad aimer with noise at the same targets with assist on and off: the hit rate should rise, stay well short of 100%, and not change for mouse. Runnable recipes: [feel](../../game-verify/feel.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Size interactive UI targets to at least 9 mm physical / 44 pt on touch. In VR use at least 2° of visual angle for direct touch at arm's length (1.6 cm at 45 cm) and 1° for a hand ray (3.5 cm at 2 m). On a TV prefer focus navigation to a pointer, place the most-used actions nearest the default cursor or thumb position, and for controller aiming start with bullet magnetism on the current target (shots bend slightly toward it), then add mild aim friction (reduce look sensitivity to ~40-60% inside a cone of 1.5× target angular radius) if players still overshoot. Tune both per input device and leave them off for mouse.

- **Unity:** UI Toolkit/uGUI: enlarge hit areas with padding or a transparent Image raycast target; for aim assist, adjust the Input System processor or Cinemachine input gain near targets.
- **Unreal:** UMG buttons with padding and minimum desired size; aim assist by scaling look input in the PlayerController's input processing when a target is inside a cone.
- **Godot:** Control nodes with custom_minimum_size and larger focus/click rects; scale look input in _unhandled_input based on angle to the nearest target.

## Traps

Tiny close buttons next to big destructive ones. Making the target bigger visually but not its hit area. Aim assist that snaps to targets behind the one the player meant. Same assist strength for mouse and gamepad. Measuring difficulty by pixel size without accounting for screen distance or FOV.

## In VR

Pointing with a hand ray amplifies hand jitter with distance, so targets must be measured in visual angle, not pixels; keep UI within arm's reach and use direct touch for small items.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Fitts' Law as a Research and Design Tool in Human-Computer Interaction](https://doi.org/10.1207/s15327051hci0701_3) (I. Scott MacKenzie, 1992). The Shannon formulation MT = a + b·log2(D/W + 1) used in HCI today, with worked examples for pointing devices.
- [The information capacity of the human motor system in controlling the amplitude of movement](https://doi.org/10.1037/h0055392) (Paul M. Fitts, 1954). The original experiments: movement time grows with the log of distance over target width.
- [Towards a standard for pointing device evaluation, perspectives on 27 years of Fitts' law research in HCI](https://doi.org/10.1016/j.ijhcs.2004.09.001) (R. William Soukoreff, I. Scott MacKenzie, 2004). How to measure throughput properly (effective width, ISO 9241-9) if you want to compare input devices or aim settings.
- [The effectiveness (or lack thereof) of aim-assist techniques in first-person shooter games](https://doi.org/10.1145/2556288.2557308) (Rodrigo Vicencio-Moreira, Regan L. Mandryk, Carl Gutwin, Scott Bateman, 2014). Three studies of five aim assists in a 3D shooter. Most lost their effect once the scene looked like a game; bullet magnetism and a wider aiming area kept working.
- [Signal-dependent noise determines motor planning](https://doi.org/10.1038/29528) (Christopher M. Harris, Daniel M. Wolpert, 1998). Motor noise grows with the size of the command, which predicts smooth velocity profiles and Fitts' speed-accuracy trade-off.
