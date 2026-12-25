# Parry, block and stamina

Also called: parry, perfect guard, deflect, block, guard break, stamina, posture, poise, chip damage, counterattack, turtling, parry window, stamina regeneration, risk and reward defense.

Decide what waiting is worth, and what acting costs. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/parry-and-stamina/

## Symptoms

- players just hold block
- fights are a waiting game
- parry spam beats everything
- parry feels impossible
- running out of stamina is frustrating
- combat feels too passive
- button mashing wins
- stamina is only annoying

## Use it when

Melee-focused action games where the choice between attacking and defending is the point. A parry asks for reading enemy timing, so it needs attacks that can be read. Stamina suits deliberate fights. Fast power fantasies and crowd brawlers often work better with cooldowns or with no budget at all.

## Not when

Don't add stamina to fix button mashing before checking enemy interrupts, recovery frames and damage: any of them may be the cause. Don't add a parry to a game whose enemies have no readable timing. Don't add stamina just because similar games have it.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- parry window length: how many players can use it
- reward for a parry: how much attacking it is worth giving up
- cost of a failed parry: whether it is a gamble
- chip damage and guard break: whether holding block ends
- unblockable and unparryable attacks: whether one answer covers all
- stamina cost per action: how long a turn lasts
- regeneration rate and delay: how long the pause is
- penalty at zero stamina: how much running out is feared
- enemy attack rhythm and windups: whether timing can be read
- input buffer and mash handling: whether presses or timing win

## Shipping bar

What a shipped version does that a first working version leaves out: Holding block is safe but gives no counter; a press timed just before the hit leaves the attacker open; presses from mashing do not count toward the timing; the most effective way to play was checked against the enjoyable one in playtests.

Signs of the first-try version, to look for in a render or a run:
- Tapping the defend button rapidly parries everything
- One defense answers every attack
- Players stand and wait because attacking is the riskier choice

From [Master of the Katana: Melee Combat in 'Ghost of Tsushima'](https://www.youtube.com/watch?v=1ih5BxnJu2I).

## Targets and checks

Script a defender that only blocks, one that only mashes the defend button, one that parries with a small random timing error and one that only attacks, and run each against common enemies: none of the lazy ones should win reliably or faster than mixed play. Test the parry window at the lowest frame rate and with the input buffer on. In playtests, watch how long players wait without acting and ask why they waited. Runnable recipes: [feel](../../game-verify/feel.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Write down what each defensive action costs and gives: block, parry, dodge. Make block safe but without an opening, or leaky, and make parry pay with an opening at the risk of a full hit when mistimed. Judge the parry window from a press that ignores mashing. Mark attacks that cannot be parried or blocked, show them differently, and give each an answer. If stamina exists, keep one table of costs, regeneration rate, delay before regeneration and what happens at zero, and leave traversal outside fights free unless the design needs it. Keep windows and costs in data. Log, per fight: share of hits blocked, parried, dodged and taken, time with stamina empty, and time neither side attacks.

- **Unity:** Timestamps in the input callback (Input System started) and an animation event or timeline that marks the attack's hit frame; stamina as plain data with a ScriptableObject for costs.
- **Unreal:** Gameplay Ability System: stamina as an attribute, costs and regeneration as Gameplay Effects, parry and hit windows as AnimNotifyStates that add gameplay tags.
- **Godot:** AnimationPlayer method tracks to open and close windows, input timestamps from _unhandled_input, stamina in a Resource with regeneration in _physics_process.

## Traps

A parry that beats every attack, so nothing else needs choosing. Mashing that parries. Punishing an empty stamina bar so hard that the fight stops while it refills. Charging stamina for running between fights. A penalty that skilled players never meet and new players meet constantly.

## In VR

A physical swing or raised shield replaces the button. Judge a parry by weapon speed and direction near contact, and do not drain stamina for a real arm movement without feedback the player can feel or hear.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Master of the Katana: Melee Combat in 'Ghost of Tsushima'](https://www.youtube.com/watch?v=1ih5BxnJu2I) (Chris Zimmerman (Sucker Punch), 2021, Minutes 8 to 11). Block, the timed parry, the mashing exploit and the rule that the effective way to play should be the fun one.
- [Public Test - Meta Changes](https://www.ubisoft.com/en-us/game/for-honor/news-updates/1IZoiczWorTTTsrEYprgzR/public-test-meta-changes) (Ubisoft, For Honor, 2017). A shipped game drifting defensive, and the changes to parry, chip damage and stamina tried against it.
- [Developer Letter: Combat changes during the Age of War](https://www.conanexiles.com/?p=16687) (Funcom, Conan Exiles, 2023). Why attacks were made expensive and stamina quick to return.
- [Dying Light 2 update 1.24: changes to the stamina system](https://www.psu.com/news/dying-light-2-update-1-24-rolls-out-for-major-changes-to-stamina-system-bug-fixes-full-patch-notes-listed/) (PlayStation Universe, reporting Techland's patch notes, 2025). Stamina taken off parkour so that it stays a combat resource.
- [GDC 2026: A Personal Account](https://www.invisiblefriends.net/gdc-2026-a-personal-account/) (Invisible Friends, 2026). Notes on Sucker Punch's Ghost of Yotei talk: a stamina-based disarm that was cut, and parries changed to run through a whole combo.
- [Parries are the Mindkiller](https://critpoints.net/2024/03/30/parries-are-the-mindkiller/) (Celia Wagar (CritPoints), 2024). The case against a parry that answers every attack.
