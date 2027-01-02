# High key, low key

Also called: high key, low key, tonal key, chiaroscuro.

Choosing how bright the whole picture lives is choosing its mood. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/value-key/

## Symptoms

- night scene looks gray
- no mood

## Use it when

When a scene has no mood, when nights look gray, and when you plan how the levels of a game differ. In a competitive game, reading the enemy comes before mood. A screen with long text should not be dark and low in contrast at once.

## Not when

UI for long reading should not be low key and low contrast.

## Targets and checks

Histogram mean and spread fall in the intended quadrant; extremes appear only near the focal point. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Pick a key (mean L) and contrast (L spread) that match the mood. High key: mean L above 0.7. Low key: below 0.35 with accents above 0.8 covering under 5%.

- **Unity:** Set fixed exposure in the Volume while you choose the key, because automatic exposure pulls every scene back toward the middle.
- **Unreal:** Set Min EV100 and Max EV100 to the same value in the Post Process Volume while you choose the key, so that eye adaptation does not undo it.
- **Godot:** Turn off auto exposure in CameraAttributes while you choose the key, and set the tonemap exposure in the Environment by hand.

## Traps

Staying in the exact middle, where the default light of most engines puts you. Making a night by turning everything down: a night needs a few lights to be dark against. Giving all levels the same key, so that none feels like a change.

## In VR

Headset panels differ in how dark black gets. Check low-key scenes on the device, and keep a few lights the eyes can hold on to.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [What is Chiaroscuro in Film?](https://www.studiobinder.com/blog/what-is-chiaroscuro-definition-examples/) (StudioBinder). Strong light-dark as a storytelling tool, with film frames.
- [Connecting Visuals to Gameplay at Valve](https://cdn.fastly.steamstatic.com/apps/valve/2008/MIGS08_ConnectingVisualsToGameplay.pdf) (Jason Mitchell, 2008, Pages 57 and 69). How a night stays dark and the player still sees enough.
- [Zone System](https://en.wikipedia.org/wiki/Zone_System) (Wikipedia). Ansel Adams' way of planning where each tone lands.
- [Painting with Light](https://openlibrary.org/works/OL3522297W) (John Alton, 1949). A cinematographer's classic on lighting for mood.
