# Health bars

Also called: health bar, HP bar, life bar, hearts, damage trail, ghost health, chip bar, segmented health bar, shield bar, boss health bar, enemy health bar, low health warning, critical health.

Show how much is left, how much just went, and when to run. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/health-bars/

## Symptoms

- players don't notice they are about to die
- I can't tell how much damage that hit did
- enemy health bars cover the whole screen
- players can't tell armor from health
- players don't know if they are making progress on the boss
- the low health effect is annoying
- the health bar feels flat and lifeless
- bar or hearts for my game

## Use it when

Whenever damage adds up over several hits and the player can act on it: back off, block or heal. If one hit kills, there is nothing to draw. If the character or the world can carry the same fact, such as a limp or lights on a suit, see the lesson on diegetic cues and keep a plain bar as an option.

## Not when

Do not add a bar where one hit kills. Do not pad the last sliver of health in a competitive game or one that shows exact numbers, where players will measure it and feel cheated. Do not add a second layer before players read the first. Do not flash the whole screen.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- shape: bar, hearts, pips or number set how fast and exact the read is
- segment size: whether remaining hits can be counted
- hold and drain time of the lost chunk: whether the size of a hit registers
- low health channels: screen, sound, rumble and animation decide whether it is noticed
- warning threshold: how often the player feels in danger
- position: how long the glance away from the action is
- enemy bar visibility rule: information against clutter
- damage against maximum health: whether a chunk is wide enough to see
- hidden protection near zero: how often players survive by a sliver
- regeneration delay and its cue: whether players know to hide or to heal

## Shipping bar

What a shipped version does that a first working version leaves out: Gears of War shows damage with a cue at the center that fades in from its edges, with arrows toward the threat and a sound at the critical point, and makes the last portion of health tougher than the rest.

Signs of the first-try version, to look for in a render or a run:
- Health only snaps to a new length
- Low health is a color change in a corner
- Every enemy wears a bar from the moment it appears

From [Bridging the Gap Between UX Principles and Game Design](https://www.youtube.com/watch?v=73Pqsk74Jc0).

## Targets and checks

Pause a playtest right after a hit and ask how much was lost and how many hits are left. Play once muted and once without looking at the HUD area: low health must still be noticed. Log health at deaths and narrow escapes. With the largest number of enemies on screen, capture frames and check that no bar covers an attack wind-up. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Keep health as data (current, maximum, extra layers) that the widget only reads. Choose the shape from the question: hearts or pips when hits are few, a bar for a share of the whole, a number only where the player does sums with it. On damage drop the front fill at once, hold a paler back fill for 0.5 s, then drain it at about 0.6 of the bar per second. Tick long bars at a round amount of health. Make low health noticeable without a glance: a cue near the center or around the edges plus a sound, both with intensity settings. Show an enemy bar only when that enemy was hit recently or is targeted, anchor it above the head, keep it on screen and cap how many are drawn.

- **Unity:** uGUI: two stacked Images with Image Type set to Filled, driven through fillAmount, or a UI Toolkit VisualElement whose width is a percentage. Place enemy bars with Camera.WorldToScreenPoint and hide them when the point is behind the camera, or give each a World Space Canvas.
- **Unreal:** UMG: two overlaid Progress Bars set by Percent. For enemies, a Widget Component with Space set to Screen above the head; draw segment ticks in the bar's material.
- **Godot:** Two stacked TextureProgressBar or ProgressBar nodes, with the trailing one tweened. For enemies use Camera3D.unproject_position and is_position_behind to place a Control.

## Traps

A bar that snaps with no trace of what was lost. Low health shown only by a color change in a corner. A red screen so strong that it hides the attacker. A warning sound that repeats through a whole long fight. A shield or armor layer that nobody can tell from health. Bars over every enemy from the start, covering wind-ups and faces. Ticks so dense that they turn into gray.

## In VR

Put your own health on a wrist, weapon or panel, and enemy bars in the world above the head. Avoid full-view red flashes and pulsing vignettes, which are much stronger in a headset.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Honoring the Blade: Lethality and Combat Balance in 'Ghost of Tsushima'](https://www.youtube.com/watch?v=dKS2kaI3aXE) (Theodore Fishman (Sucker Punch), 2021, Minutes 3 to 4 and 17 to 19). Why Sucker Punch dropped a shield layer on enemy health and brought a health bar back for duels.
- [Bridging the Gap Between UX Principles and Game Design](https://www.youtube.com/watch?v=73Pqsk74Jc0) (Jim Brown (Epic Games), 2018, Minutes 21 to 24). How Gears of War tells you that you are dying with no health bar at all.
- [Damage Presentation](https://derek-daniels.squarespace.com/blog/2013/3/1/damage-presentation) (Derek Daniels, 2013). Compares a plain bar with the lagging second layer of Street Fighter Alpha 3, side by side.
- [Improved health bars, coming soon to a league near you!](https://www.surrenderat20.net/2013/02/improved-health-bars-coming-soon-to.html) (Surrender at 20, quoting Riot's Xelnath, 2013). A before and after of tick marks when health totals outgrew the old notches.
- ['God of War Ragnarök': Building the UI for a AAA Sequel](https://www.youtube.com/watch?v=C5gfkeFXDq8) (Zach Bohn (Santa Monica Studio), 2023, Minutes 28 to 30). What happens to a boss bar design when the combat team keeps adding bosses to one fight.
- [Rules of the Game: Another Five Techniques from Particularly Crafty Designers](https://www.youtube.com/watch?v=MVq1-y7ailE) (Luke Muscat and others, 2017, Minutes 55 to 59). A placeholder bar gets layer after layer on stage, then the speaker asks what it was for.
- [XBOX Accessibility Guideline 103](https://docs.xbox.com/build/game-principles/accessibility/xag-deep-dives/xag-103-additional-cues) (Microsoft). Why a critical state should reach the player through more than one sense.
