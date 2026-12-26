# Diegetic and non-diegetic cues

Also called: diegetic UI, non-diegetic UI, HUD, spatial UI, meta UI, in-world interface, immersion, health indicator, minimap, screen effects.

Put the ammo count on the gun, or leave it in the corner. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/diegetic-and-non-diegetic/

## Symptoms

- HUD covers the screen and breaks immersion
- players cannot read the ammo counter on the gun
- players do not notice they are low on health
- interface feels pasted on top of the world
- players miss the in-world indicator
- damage effect hides the enemies
- how to make a game without a HUD

## Use it when

Use diegetic and spatial elements when the fiction can explain them and the player can read them where they are: a gadget in hand, a light on a suit, a marker over a door. Keep a plain overlay for numbers that must be exact at a glance, and for anything whose loss ends the run. Mixing kinds is normal.

## Not when

Do not remove information to make a screenshot cleaner. Do not force diegetic UI into a camera that cannot see it, such as a suit display in first person. Do not rely on a single channel for a critical state. Do not move the whole HUD at once: move one element and measure it.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- What is shown at all: an item nobody needs can be removed instead of moved
- When it shows: always, on change, on request, only in danger
- Slot: overlay, spatial, meta or diegetic
- Size, contrast and position: whether it is read in time
- Second channel: sound, rumble or animation for the same state
- Camera: whether a thing on the body or weapon is in view
- Player options: HUD scale, opacity and per-element switches

## Targets and checks

Capture each element in the brightest, darkest and busiest scenes at the smallest supported screen size: every value must be readable. In a playtest, pause at random and ask for health, ammo and objective: compare correct answers with the overlay version. Play once muted and once in grayscale: every critical state must still be noticed. With damage effects at full strength, enemies and hazards must stay visible.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

List every piece of information the player needs. For each, record when it is needed, how fast it must be read, how exact it must be and what missing it costs. Give each one a slot: screen overlay (non-diegetic), marker in the world that characters cannot see (spatial), screen effect standing for a body state (meta), or object or display that exists in the world (diegetic). Sort audio cues the same way: a sound with a source in the world, or music and interface sounds that only the player hears. Move an item into the world only if it stays readable in the worst case: smallest supported screen at normal viewing distance, darkest and busiest scene, usual camera angle. Keep an overlay or a hold-to-show fallback for anything exact or critical. Give every critical state a second channel (sound, rumble or animation). Drive all presentations from the same game data so an element can change slot without touching game logic.

- **Unity:** Screen HUD: a Canvas in a Screen Space render mode. In-world panel: set the Canvas Render Mode to World Space and parent it to the object. Status drawn on a model: change a material property through a MaterialPropertyBlock. World sound: an AudioSource with spatialBlend 1; interface sound: spatialBlend 0.
- **Unreal:** Screen HUD: a UMG widget added to the viewport. In the world: a Widget Component with Space set to World; Space set to Screen gives a spatial marker that always faces the player. Status on a model: a parameter on a Material Instance Dynamic.
- **Godot:** Screen HUD: Control nodes under a CanvasLayer. In-world text: Label3D. In-world panel: draw Controls into a SubViewport and show its ViewportTexture on a mesh. World sound: AudioStreamPlayer3D; interface sound: AudioStreamPlayer.

## Traps

Removing the HUD to look cinematic and leaving players without the information. Putting a number on a weapon that the camera shows edge-on. Signaling low health only with color or only with blood on the screen. Making a screen effect so strong that the thing hurting you disappears behind it. Building an expensive in-world gadget before checking that it answers the question as fast as a flat one.

## Variants

The four places a piece of information can live. Most games use more than one.

- **Overlay (non-diegetic)** (exact numbers): Bars, counters and maps drawn over the picture. Cost: the least to build. Good: Exact and legible.. Watch out: Covers the view and sits outside the world..
- **Spatial** (pointing at places): Markers and outlines placed in the 3D world that no character can see. Cost: rules for occlusion and clutter. Good: Says where without a map.. Watch out: Many markers bury the scene..
- **Meta** (body states): Screen effects and sounds that stand for what the character feels: blood, blur, a heartbeat. Cost: tuning so it never blinds. Good: Noticed without looking anywhere.. Watch out: Vague: hurt, but how hurt?.
- **Diegetic** (the fiction can explain it): A watch, a map in hand, a number on the gun, lights on a suit. Cost: models, animation and legibility work. Good: Stays inside the world.. Watch out: Hard to read far away, in the dark or off camera..

## In VR

A HUD fixed to the view is hard to focus on and sits on top of near objects. Put information on the hands, tools or body, or on a panel placed in the world at a reading distance, and judge legibility in the headset.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Game UI Discoveries: What Players Want](https://www.gamedeveloper.com/design/game-ui-discoveries-what-players-want) (Marcus Andrews, 2010). A designer's tour of the four kinds through Far Cry 2, Dead Space, Team Fortress 2 and World of Warcraft, with what each one gave up.
- [Beyond the HUD: User Interfaces for Increased Player Immersion in FPS Games](https://publications.lib.chalmers.se/records/fulltext/111921.pdf) (Erik Fagerholt, Magnus Lorentzon, 2009). The thesis that split the question into fiction and space, with many shooter examples and guidelines.
- [Removing the HUD: The Impact of Non-Diegetic Game Elements and Expertise on Player Involvement](https://eprints.whiterose.ac.uk/id/eprint/130581/1/Diegesis_and_immersion_final.pdf) (Ioanna Iacovides, Anna Cox, Richard Kennedy, Paul Cairns, Charlene Jennett, 2015). A measured comparison, and a warning that expert and new players do not react the same way.
- [Crafting Destruction: The Evolution of the Dead Space User Interface](https://gdcvault.com/play/1017723/Crafting-Destruction-The-Evolution-of) (Dino Ignacio, 2013). The lead UI designer on how the series arrived at its in-world interface.
- [XBOX Accessibility Guideline 103](https://docs.xbox.com/build/game-principles/accessibility/xag-deep-dives/xag-103-additional-cues) (Microsoft). Why a state the player must notice should not arrive through one sense only.

Shipped games:

- **Dead Space**: Put health on the character's back and menus in the world, under fixed rules: the character stays on one side, important items stay low enough to be seen, and each color means one thing. [Crafting Destruction: The Evolution of the Dead Space User Interface](https://www.youtube.com/watch?v=pXGWJRV1Zoc)
