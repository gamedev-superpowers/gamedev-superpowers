# Invincibility frames

Also called: i-frames, iframes, mercy invincibility, invulnerability, invuln frames, damage immunity, post-hit invincibility, dodge roll i-frames, grace period after hit, blinking sprite, knockback invincibility, SetCanBeDamaged.

A moment of safety after taking damage. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/invincibility-frames/

## Symptoms

- player dies instantly from overlapping hits
- damage ticks every frame while touching an enemy

## Use it when

Use it for players in action games and for anything that can stand inside a hazard. Give most enemies no timer, or quick weapons will feel weak; remember which targets each swing already hit instead. Shorten the window on harder settings.

## Not when

Don't give enemies a shared invincibility timer from every hit, since a weak hit then blocks a strong one; track what each swing already hit instead. Don't use it for continuous damage such as lava or poison, where a damage tick rate is the right tool. In games with one-hit deaths or no health there is nothing to protect.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Length of the window: how long a mistake is forgiven, and how easily players walk through danger on purpose.
- First safe frame of a dodge: protection that starts late makes a correct reaction fail.
- Knockback: distance from the source when the window ends.
- Telegraph length of the attack: if players cannot see it coming, a longer window only hides that.
- Hitbox shape and active frames of the attack: a hitbox that stays on too long hits after the dodge.
- Number of attackers that may strike at once: overlapping hits drain health right after the window.
- Feedback: blink, tint and sound have to end when the protection ends.

## Shipping bar

What a shipped version does that a first working version leaves out: In Dreamscaper the dodge protects from its first frame and for a fairly generous time, and it can break out of almost any other action, so a player who sees the danger late can still save themselves. The team judged this fairer than a tight window.

Signs of the first-try version, to look for in a render or a run:
- The dodge animation starts but the first frames can still be hit
- The dodge cannot interrupt an attack, so the protection is never there when it is needed
- The blinking stops before or after the real protection
- Standing in a hazard drains health every frame once the window ends

From [Dreamscaper: Killer Combat on an Indie Budget](https://www.youtube.com/watch?v=3Omb5exWpd4).

## Targets and checks

Hold the player in a spike for 3 seconds with knockback off and assert the number of accepted hits equals ceil(3 / window), for example 6 at 0.5 s, and not one per frame; repeat at 30 and 144 fps and get the same count. Log the timestamps of accepted damage. Assert that the blink ends within one frame of the protection ending because both use one timer, that pits still kill during the window, and that the knockback leaves the player outside the hazard when it ends. Runnable recipes: [feel](../../game-verify/feel.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

When damage is accepted, start a timer of 0.5 to 1 s and reject new damage while it runs. Blink or tint the character for exactly that long, and push them away from the source so they are clear when it ends. For a dodge, set the safe window in the animation data. When the window ends, check for overlaps again: an enter event does not fire a second time for something that never left. Pits and scripted deaths ignore the timer.

- **Unity:** Store `invulnerableUntil = Time.time + duration` and early-out in your damage handler; blink by toggling Renderer.enabled while that same time has not passed. For contact that lasts, use OnTriggerStay, because OnTriggerEnter fires once.
- **Unreal:** AActor::SetCanBeDamaged(false) plus a timer, or a Gameplay Tag (State.Invulnerable) blocking GameplayEffects in GAS.
- **Godot:** A Timer node; ignore damage while it runs, then check get_overlapping_areas() when it ends, because area_entered does not fire again. If you turn off the hurtbox's `monitorable` instead, use set_deferred inside a signal.

## Traps

Stopping the blink before the protection ends, or after it. The player trusts what they see, so both must use one timer. Leaving the character inside the hazard when the window closes, which makes a slow version of the same bug. Giving an enemy one shared timer, so a weak hit blocks a strong one. Flashing the whole screen at high contrast, which can trigger seizures.

## In VR

Fast full-screen or full-body blinking near the face is uncomfortable and a photosensitivity risk in a headset. Prefer a color tint on the hands, a soft vignette and a haptic cue.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [How to Create Invulnerability Frames in Unity](https://dev.to/aleksandrhovhannisyan/invincibility-frames-in-unity-how-to-make-a-player-flash-when-taking-damage-4nkm) (Aleksandr Hovhannisyan, 2020). Trace the early return in the damage handler and the coroutine that flashes the model. Keeping the collider on the parent lets contacts continue while damage is blocked.
- [Mercy Invincibility (trope page, with game history)](https://tvtropes.org/pmwiki/pmwiki.php/Main/MercyInvincibility) (TV Tropes, 2024). Catalog of how classic games implement post-hit invulnerability, its typical lengths and its visual language (blinking, knockback).
- [Game Feel: A Game Designer's Guide to Virtual Sensation](https://www.routledge.com/Game-Feel-A-Game-Designers-Guide-to-Virtual-Sensation/Swink/p/book/9780123743282) (Steve Swink, 2008, Polish metrics chapter). Blinking and knockback as feedback that communicates the state change.
- [Dreamscaper: Killer Combat on an Indie Budget](https://www.youtube.com/watch?v=3Omb5exWpd4) (Ian Cofino (Afterburner Studios), 2022, Minutes 7 to 9 and 22 to 23). Why the dodge is safe at once, lasts generously and can cancel almost anything.

Shipped games:

- **Dreamscaper**: Player hits freeze attacker and target for about 115 ms while effects and camera keep moving, eased in and out by a curve. Shake depends on the kind of attack, and the dodge is invincible from the start, for a generous time. [Dreamscaper: Killer Combat on an Indie Budget](https://www.youtube.com/watch?v=3Omb5exWpd4)
