# Hit stop

Also called: hitstop, hit pause, hit freeze, impact frames, freeze frames, hitlag, hit lag, frame freeze, juice, game feel, CustomTimeDilation, weighty hits.

A short freeze that lets a hit land. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/hit-stop/

## Symptoms

- hits feel weightless
- players can't tell whether an attack connected
- combat feels floaty

## Use it when

Use it selectively for deliberate melee blows, parries, heavy landings and finishing hits where a brief pause sells mass. Hit stop is only one way to make hits feel powerful and is unsuitable for many melee games: skip it (or keep it imperceptible) in momentum-driven or physics-simulated melee, fast crowd brawlers where frequent pauses chop up flow, competitive online melee where freezes disrupt timing reads, rapid-fire weapons, and VR. Before adding a freeze, check anticipation and follow-through, target recoil or stagger, knockback, hit flash, and layered impact audio. Those sell weight without pausing control.

## Not when

Hit stop is not the default answer for melee impact. Skip it for momentum- or physics-driven melee, fast crowd-flow combat where frequent freezes break rhythm, rapid-fire weapons, multi-target sweeps, ranged shooters, and anything held in VR. In online games freeze only the visuals unless both sides agree on the pause, or simulations drift apart. Before adding a freeze, check anticipation and follow-through, target recoil or stagger, knockback, hit flash, and impact audio.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Wind-up and follow-through of the attack itself: a hit with no startup has no weight to release (see attack phases).
- Target reaction: recoil, stagger, and knockback distance and direction.
- Flash, particles and decals at the contact point.
- Impact sound: weight, variation and room in the mix.
- Camera: a shake or short push scaled with the hit.
- Contact pause: its length per attack weight, and whether the attacker, the target or both hold.

## Shipping bar

What a shipped version does that a first working version leaves out: Dreamscaper stops only for the player's own attacks and holds only the attacker and the character hit, for about 115 ms (around seven frames at 60 fps), while effects and camera keep moving. An authored curve eases into the stop and out of it, which the team found less disruptive than halting dead. The same system also slows time for attack anticipation, dodges and hit effects.

Signs of the first-try version, to look for in a render or a run:
- The whole screen freezes, particles and camera included
- Speed drops to zero and back in one frame, which reads as a dropped frame
- Taking damage stops the game exactly like landing a blow
- The pause lands on a frame where the attack's pose does not read as a strike

From [Dreamscaper: Killer Combat on an Indie Budget](https://www.youtube.com/watch?v=3Omb5exWpd4).

## Targets and checks

Log the real duration of each freeze in milliseconds: light hits 50-70 ms, heavy hits 100-120 ms, and a hard cap around 150 ms for ordinary hits, even when they overlap. Run it at 30, 60 and 144 fps and assert the duration is the same within one frame. Assert that a button pressed during the freeze is performed right after it, and that particles, audio and UI still advance during it. Capture frames around contact with the freeze on and off and compare. Runnable recipes: [feel](../../game-verify/feel.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

When a hit connects, hold both fighters for 50 to 120 ms, longer for heavier attacks. Store the remaining pause on each character and count it down with real time. Keep reading input and buffering it during the pause. Leave particles, audio, camera and UI running, and let the target tremble by a pixel or two.

- **Unity:** Prefer per-object freeze (Animator.speed = 0, cache and zero Rigidbody velocity) over Time.timeScale. If you use timeScale, drive the stop timer with Time.unscaledDeltaTime.
- **Unreal:** Set CustomTimeDilation on the attacker and victim actors (≈0.01) and restore it with a real-time timer. Global time dilation also slows every other actor and Niagara effect.
- **Godot:** AnimationPlayer.speed_scale = 0 on both fighters. Engine.time_scale is global, so time the stop with a SceneTreeTimer created with ignore_time_scale = true.

## Traps

Treating hit stop as the default fix for every melee game instead of fixing weak wind-up, follow-through, target recoil or impact sound first. Setting the global time scale to zero, then waiting on a timer that is frozen too. Restarting the pause on every frame the blade overlaps, which locks both fighters in place. Giving a light jab and a hammer the same pause, so neither one feels heavy. Dropping the button the player pressed during the freeze, which breaks combos.

## In VR

Never freeze anything the player is holding or the head: tracked hands can't stop, and a frozen weapon slips out of the hand. Slow or freeze the VICTIM (and its ragdoll), add a short controller haptic pulse and an audio transient.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Stop for Big Moments! [Design Specifics]](https://www.youtube.com/watch?v=OdVkEOzdCPw) (Masahiro Sakurai, 2022). Watch how a brief pause draws attention to an impact, then compare the same timing trick on events beyond combat.
- [Eight Hit Stop Techniques [Design Specifics]](https://www.youtube.com/watch?v=tycbMSjDDLg) (Masahiro Sakurai, 2022). Compare eight ways to shape the pause around a hit. Try one change at a time on the same attack.
- [Juice It or Lose It](https://www.youtube.com/watch?v=Fy0aCDmgnxg) (Martin Jonasson, Petri Purho, 2012). Live demo adding hit pause, shake and particles one by one to a Breakout clone, so you see each effect's contribution.
- [Secrets of Game Feel and Juice](https://www.youtube.com/watch?v=216_5nu4aVQ) (Mark Brown (Game Maker's Toolkit), 2015). Short, well-chosen examples of freeze frames and related feedback in shipped games.
- [Game Feel: A Game Designer's Guide to Virtual Sensation](https://www.routledge.com/Game-Feel-A-Game-Designers-Guide-to-Virtual-Sensation/Swink/p/book/9780123743282) (Steve Swink, 2008, Polish metrics chapter (effects that sell impacts)). Frames hit stop as 'polish' that changes perceived physicality without changing the simulation.
- [Dreamscaper: Killer Combat on an Indie Budget](https://www.youtube.com/watch?v=3Omb5exWpd4) (Ian Cofino (Afterburner Studios), 2022). A shipped action game's numbers: a stop of about 115 ms on the attacker and target only, eased by a curve while effects and camera keep going.

Shipped games:

- **Dreamscaper**: Player hits freeze attacker and target for about 115 ms while effects and camera keep moving, eased in and out by a curve. Shake depends on the kind of attack, and the dodge is invincible from the start, for a generous time. [Dreamscaper: Killer Combat on an Indie Budget](https://www.youtube.com/watch?v=3Omb5exWpd4)
