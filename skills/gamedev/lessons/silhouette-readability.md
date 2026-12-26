# Silhouette readability

Also called: silhouette test, character silhouette, readable shapes, shape language, readability at small size, thumbnail test, black fill test, pose clarity, visual readability, negative space pose, silhouette, readability, staging.

Can you recognize a pose with all the detail removed?. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/silhouette-readability/

## Symptoms

- Character pose is hard to read
- Arms disappear against the body
- pose is unclear
- characters look alike

## Use it when

Block in a character or a new animation before spending time on costume details.

## Not when

Don't spend a silhouette pass on characters the player never has to identify, such as background crowds. In very small pixel art (about 16 px) there may be no room for a gap between arm and body; separate the arm with a lighter or darker color instead. Treat the check as a gate for heroes, enemies and pickups the player must identify fast, not a reason to redraw every asset. If a shape fails at gameplay size, fix the pose or outline rather than adding rim lights or outlines to rescue it.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Pose: gaps between limbs, weapon and torso decide whether the action reads at all.
- Camera: height and angle decide which gaps stay open; a pose that is clear from the side can close from above.
- Outline of the costume: one large feature that no other character has tells them apart.
- Lightness against the background: a clear outline still disappears in front of an equally dark wall (see value-grouping).
- Animation: a longer hold on the key pose gives the player time to read it (see telegraphing).
- Clutter: effects, fog and overlapping characters can hide a good outline.

## Targets and checks

Fill the sprite or model with one flat colour and render it at gameplay size, then at 64 px and 32 px tall, from every camera angle the game uses (side, three-quarter, overhead). Measure the narrowest gap between hand and torso at the smallest size: it should be at least 2 px, and you should repeat the measurement from overhead. Put all enemy types in one image and compute the overlap (intersection over union) between each pair of masks; align the masks at the feet and scale them to the same height first, look closely at every pair above 0.7, and let the naming test below decide. Ask someone to name each shape from the 32 px image. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Pick the key frame of each action, fill the character with one flat color and render it through every gameplay camera at the size players see, then at 64 px and 32 px tall. Keep at least 2 px of background between hand, weapon and torso at the smallest size. If the gap closes, change the pose first (lift the elbow, turn the body toward three-quarter view, hold the weapon away from the torso), and only then the outline of the costume. The shape must also show which way the character faces.

- **Unity:** Preview a solid SpriteRenderer silhouette with an unlit replacement material.
- **Unreal:** Use an unlit constant-color material in a test level.
- **Godot:** Use a CanvasItem shader that preserves alpha and replaces RGB.

## Traps

Checking only the front view. A clear gap can close from an overhead camera. Arms glued to the body. Symmetrical front views. Props held in front of the torso. Trusting color to tell two characters apart.

## In VR

Check the pose from both eyes at typical encounter distance.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Dota 2 Workshop — Character Art Guide](https://help.steampowered.com/en/faqs/view/0688-7692-4D5A-1935) (Valve, Silhouette). See how large shapes distinguish characters at game scale.
- [Illustrative Rendering in Team Fortress 2](https://steamcdn-a.akamaihd.net/apps/valve/2007/NPAR07_IllustrativeRenderingInTeamFortress2.pdf) (Jason Mitchell, Moby Francke, Dhabih Eng, 2007, Section 4.1, Character Modeling). How Valve designed every class silhouette to read instantly across the map before color or detail.
- [The Illusion of Life: Disney Animation](https://en.wikipedia.org/wiki/The_Illusion_of_Life) (Frank Thomas, Ollie Johnston, 1981, Chapter 3, Staging). Disney's classic rule of staging actions in clear silhouette so the eye reads intent in a fraction of a second.
- [The Animator's Survival Kit](https://en.wikipedia.org/wiki/The_Animator%27s_Survival_Kit) (Richard Williams, 2001, Poses & Silhouettes). Practical breakdowns showing how pulling limbs clear of the torso turns muddy poses into readable action.
- [Clarity in League](https://www.leagueoflegends.com/en-us/news/dev/clarity-in-league/) (Riot Games). Silhouettes as the first test of champion readability in a fast game.
- [The Art of 'Overwatch': Evolving a Legacy](https://gdcvault.com/play/1024268/) (Bill Petras and Arnold Tsang, 2017). A cast designed to be told apart instantly.

Shipped games:

- **Team Fortress 2**: Valve gave each of the nine classes its own silhouette, through body proportions, weapons, shoes and hats, and checked them as flat black shapes. Rim highlights, and shadows that turn cool instead of black, keep the shapes readable. Maps use mostly muted colors and painted textures with little noise. [Illustrative rendering in Team Fortress 2](https://doi.org/10.1145/1281500.1281666)
