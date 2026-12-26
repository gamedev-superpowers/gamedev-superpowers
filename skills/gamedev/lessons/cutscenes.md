# Cutscenes

Also called: cutscene, cinematic, skip cutscene, in-engine cinematic, pre-rendered video, camera blend, gameplay transition, sequencer, timeline, hide loading, movie scene, intro video, story scene, cinematic intro, ending scene.

Take control politely, give it back cleanly. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/cutscenes/

## Symptoms

- players cannot skip the cutscene
- skipping a cutscene breaks the quest
- character pops after the cutscene
- camera jumps when the cutscene ends
- cutscene shows the wrong outfit
- stuck with no controls after a cutscene
- show a short movie before the boss fight
- introduce a character with a cinematic camera
- tell the story between levels
- play an intro video when the game starts

## Use it when

Moments that need a camera or performance the player would ruin or miss: an introduction, a turning point, an arrival. When the player can keep control and still get the information, let them: dialogue during play, a door that frames the view or a short camera nudge costs less.

## Not when

Do not build a cutscene for information that fits a line of dialogue during play, or render video of a scene that shows a customizable character.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- How much control the player keeps
- Engine-run or video
- Scene length and where it sits relative to retries and saves
- Skip, pause and replay
- Staging footprint and where actors must stand
- Camera, pose and velocity match at entry and exit
- What loads behind it

## Targets and checks

For each scene, skip on the first frame, at several points and on the last frame, then compare world state with a full watch. Trigger it from unusual positions, mid-jump and mid-combat. Hold attack and move through the transition. Play it with the longest subtitles, a custom character, another aspect ratio and a slow disk.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Before building, say whether the scene is engine-run or video and why. Give each scene one exit path that runs exactly once on natural end, skip and error: apply world and quest changes, place actors, restore camera, HUD, input, audio and time scale. Do not hang state changes on timeline events that a skip jumps over. Require a deliberate skip (hold with visible progress, or a confirm) and flush held input before returning control. Pause when the game is paused or loses focus, and save scenes to a list the player can replay. If a load hides behind the scene, decide what happens when the player skips before it finishes.

- **Unity:** Timeline with a PlayableDirector for engine scenes, VideoPlayer for video. To load behind a scene, hold AsyncOperation.allowSceneActivation false; progress stops at 0.9 and later async operations wait.
- **Unreal:** Level Sequence. OnFinished fires only on a natural finish and OnStop when stopped, so route both to the same outcome; GoToEndAndStop applies the sequence's When Finished rules.
- **Godot:** AnimationPlayer for engine scenes; to skip, apply the outcome yourself and do not rely on method tracks you jumped past. VideoStreamPlayer plays only Ogg Theora without extensions and decodes on the CPU.

## Traps

Story or world changes keyed to animation events that never fire when skipped. A skip on any button, pressed by someone who was still fighting. An unskippable scene right before a hard section, seen again on every retry. No pause. Handing back control with an enemy already swinging. Subtitles and volume settings that apply to play but not to the video.

## In VR

Do not move or rotate the player's view for the sake of a shot. Keep them in place with head tracking live and stage the action around them, or fade, reposition and fade back.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Keyframes and Cardboard Props: The Cinematic Process Behind 'God of War'](https://www.youtube.com/watch?v=MNinZWlhprE) (Erica Pinto (Santa Monica Studio), Blending takes from minute 31, matching gameplay from minute 37). How a game with no camera cuts gets into and out of its scenes, and what pops when position or velocity disagree.
- [The Cinematics of 'Horizon Forbidden West'](https://www.youtube.com/watch?v=gSzOv4e1ej4) (Guerrilla, GDC, Lenses and the return to the gameplay camera from minute 44). Planning shots at a very large scale so that the last one leads back into play.
- [Larian Cinematics: A Top-Down Look at Our Bottom-Up Approach in 'Baldur's Gate 3'](https://www.youtube.com/watch?v=MdmY9Mt-vz8) (Jason Latino (Larian), Scene templates from minute 6, scripted movement from minute 18, tighter staging from minute 25). Staging thousands of possible scenes around characters whose position and body are not known in advance.
- [Outriders developers explain why a tiny cutscene plays every time you open a door](https://www.pcgamer.com/au/outriders-developers-explain-why-a-tiny-cutscene-plays-every-time-you-open-a-door/) (PC Gamer, on People Can Fly). Video used to hide loading and keep co-op partners together, and what players disliked about it.
- [Blue Prince Update 1.008 Fixes Issues With “Hold to Skip” Cinematic Feature](https://mp1st.com/title-updates-and-patches/blue-prince-update-1-008-hold-to-skip-cinematic-bugs) (MP1st). Dogubomb’s patch notes for two skip bugs: a lost piece of interface and a fall out of bounds.
- [UMovieSceneSequencePlayer](https://dev.epicgames.com/documentation/en-us/unreal-engine/API/Runtime/MovieScene/UMovieSceneSequencePlayer) (Epic Games). Which events fire on a natural finish and which on a stop, and what jumping to the end does.
- [AsyncOperation.allowSceneActivation](https://docs.unity3d.com/6000.3/Documentation/ScriptReference/AsyncOperation-allowSceneActivation.html) (Unity Technologies). Holding a loaded scene until the cinematic is done, and the queue that stalls meanwhile.
- [Playing videos](https://docs.godotengine.org/en/stable/tutorials/animation/playing_videos.html) (Godot Engine). The one built-in video format and what decoding it costs.
- [Xbox Accessibility Guideline 109](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/109) (Microsoft). Letting players revisit the story by replaying cutscenes or reading a summary.

Shipped games:

- **Baldur's Gate 3**: Put a scene template with standard staging, cameras and later lights between the dialogue file and the timeline, so hand work goes only to the nodes that need something of their own. [Larian Cinematics: A Top-Down Look at Our Bottom-Up Approach in 'Baldur's Gate 3'](https://www.youtube.com/watch?v=MdmY9Mt-vz8)
