# Frame data as a balance tool

Also called: frame data, frame advantage, startup active recovery, on block, on hit, plus frames, minus frames, punishable, link combo, hit stun, block stun, fighting game balance, asymmetric balance.

Count who can act first, then give different characters different answers. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/frame-data-balance/

## Symptoms

- one character is obviously stronger
- players found an infinite combo
- a move is spammed and cannot be punished
- nobody uses most of the moves
- blocking is never rewarded
- the new character feels unfair and we cannot say why

## Use it when

Fighting games and any action game where characters or weapons differ and timing decides exchanges. Skip it for games decided by positioning or economy, where frames change little.

## Not when

Don't chase identical numbers or a flat tier list: it removes the reason to pick a character. Don't balance from the table alone; it cannot see spacing, projectiles, mix-ups or execution. Don't change frame data for a complaint that is really an unreadable animation or network delay.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- first active frame: who wins when both press
- recovery: whether a miss or a block is punished
- hit stun and block stun: advantage and which links exist
- pushback: whether the follow-up or punish reaches
- range and hitbox shape: which matchups the move works in
- damage and scaling: what winning the exchange is worth
- cancel list: what turns a safe hit into a combo
- input difficulty: how often players get the move's value
- animation and sound: whether the opponent can read it

## Shipping bar

What a shipped version does that a first working version leaves out: A published table for every move with startup, active range, recovery, advantage on hit and on block, cancel options, damage, scaling and meter effects.

Signs of the first-try version, to look for in a render or a run:
- Timings that live only inside animation clips
- No record of advantage on block
- Balance changes argued from feel alone
- Every character's light attack with the same numbers

From [Street Fighter 6: Ryu frame data](https://www.streetfighter.com/6/en-us/character/ryu/frame).

## Targets and checks

Unit test the table against the game: script two characters, land and block each move, and compare the measured advantage with the computed one. Assert that no combo loop lasts past its limit. Review use rate and win rate per move and per matchup at several skill levels, and remove one strong move from a bot to see how much it depended on it. Runnable recipes: [feel](../../game-verify/feel.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Keep every move as data at a fixed simulation rate: first active frame, active frames, recovery, hit stun, block stun, damage, pushback, range and cancel list. Generate from it a table of advantage on hit and block, every link, every punish per matchup with a range check, and every chain that returns to itself. State the startup convention once. Give each character a few strengths and stated weaknesses as target numbers, then change one value at a time and re-run the table. Drive the game and the table from the same files, and show boxes and frame counts in a training mode.

- **Unity:** Move data in ScriptableObjects, counted in FixedUpdate at a fixed step; drive hitboxes from that counter and treat Animation Events as presentation only.
- **Unreal:** Data Tables or Data Assets per move, counted in a fixed-rate combat tick; Anim Notify States can show windows in the editor but the data should own them.
- **Godot:** Move Resources counted in _physics_process; sample the AnimationPlayer from the frame counter with manual process mode so animation cannot drift from the data.

## Traps

Mixing two conventions for startup, which shifts every result by one frame. Forgetting that a later active frame changes the advantage. Ignoring pushback, so a punish on paper cannot reach. Hit stun longer than the next attack's startup with no scaling, which loops forever. Animation changed after the data was tuned.

## In VR

Frame-exact exchanges rarely fit: the player's body sets the startup. Balance by speed thresholds, reach and recovery on the game's side.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Theory: Aiding Asymmetrical Balance with Frame Data](https://www.gamedeveloper.com/design/theory-aiding-asymmetrical-balance-with-frame-data) (Matthew DeLucas). A small worked table for an indie fighter, what it can catch early and what no table can see.
- [Street Fighter 6: Ryu frame data](https://www.streetfighter.com/6/en-us/character/ryu/frame) (Capcom). The shipped numbers: every move with startup, active, recovery and advantage on hit and block.
- [Slippery Slope and Perpetual Comeback](https://sirlin.net/articles/slippery-slope-and-perpetual-comeback) (David Sirlin). Why a few frames of advantage after a good block or knockdown is a useful, temporary lead.
- [Understanding Game Balance with Quantitative Methods](https://digital.lib.washington.edu/bitstreams/9817c1be-4389-4a4d-8f6f-8a5077d78330/download) (Alexander Jaffe, 2013). Restricted play: forbid an action or a starting choice to an agent and measure what it was worth.
- [Master of the Katana: Melee Combat in 'Ghost of Tsushima'](https://www.youtube.com/watch?v=1ih5BxnJu2I) (Chris Zimmerman (Sucker Punch), 2021, Minutes 4 to 6). Human reaction time against attack speed, which limits what a startup number means.
- [AnimationPlayer](https://docs.godotengine.org/en/stable/classes/class_animationplayer.html) (Godot Engine). Playing and advancing animation from code, to keep it in step with a move's frame counter.

Shipped games:

- **Halo 3**: Keep damage and range, which make the weapon what it is, and limit it through its cadence: 0.5 to 0.7 seconds between shots slows both missed follow-ups and spamming up close. [Changing the Time Between Shots for the Sniper Rifle from 0.5 to 0.7 Seconds for Halo 3](https://www.youtube.com/watch?v=8YJ53skc-k4)
