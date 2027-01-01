# Telegraphing attacks

Also called: wind-up, attack telegraph, anticipation, enemy tells, boss tells, fair attacks, reaction time, ground marker, AOE indicator, attack warning, Anim Notify State, attack tokens.

Show it coming, then make it hurt. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/telegraphing/

## Symptoms

- players say they got hit by nothing
- deaths cluster on one enemy type
- players mash dodge constantly instead of reacting
- hard mode feels unfair rather than hard
- players cannot tell which enemy is about to attack

## Use it when

Melee and ranged enemy attacks, boss patterns, environmental hazards (falling rocks, lasers), and any player-avoidable damage. Less needed for chip damage the player cannot avoid by design.

## Not when

Don't lengthen wind-ups for attacks that are meant to be unavoidable or are only chip damage, or in games where raw reflex is the skill, such as bullet hells; show projectile positions clearly instead. In a fighting game the frame data is the design, so don't add 400 ms to fast moves. Before changing timings, check that the complaint is not really a hitbox out of sync with the animation or an attacker that is off screen.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Wind-up length: time to notice, decide and act.
- Clarity of the pose: silhouette, contrast against the background and one held key pose.
- Sound cue: works for attackers outside the view.
- Number of attackers and of different cues at once: each option the player has to consider slows the reaction.
- Order of attacks: when wind-ups overlap, keep the moments of impact apart.
- Tracking: an attacker that keeps turning until the hit makes a correct dodge fail.
- The player's answer: length of the dodge window, input delay and what a dodge can cancel.
- Camera distance and framing: whether the wind-up is on the screen at all.

## Shipping bar

What a shipped version does that a first working version leaves out: In Ghost of Tsushima the first attack of a sequence has a wind-up long enough to react to, and later attacks in the combo can be fast because the player is already anticipating them. An enemy can start its wind-up while another is still finishing, as long as every attack lands at its own moment. A player who answers each attack correctly is never hit, however many enemies there are. The team worked from about 300 ms for a simple human reaction, against player attacks that take under 250 ms.

Signs of the first-try version, to look for in a render or a run:
- Every attack in a combo has the same long wind-up, so the fight drags
- Two attacks land together and no input avoids both
- Poking enemies during their wind-up wins every fight
- An attack from off the screen has no sound of its own

From [Master of the Katana: Melee Combat in 'Ghost of Tsushima'](https://www.youtube.com/watch?v=1ih5BxnJu2I).

## Targets and checks

Write a test that loops over all attack data and fails if the time from the first tell frame to the first damage frame is under the minimum (400 ms by default, 250 ms for fast jabs on hard) or if the hitbox turns on before the anticipation ends. Log that gap in milliseconds per attack in a real run, at 30, 60 and 144 fps. In playtests, count how many players are hit by each attack on their third encounter; flag any attack that still hits more than 70%. Runnable recipes: [feel](../../game-verify/feel.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Give every damaging attack an anticipation phase of at least 400 ms (600+ ms for big hits and off-screen attackers; 250 ms only for fast jabs on hard difficulty, and since that is too short to react to, let the player predict the jab from distance or from a repeated pattern) with a held key pose, one pre-attentive cue (a color flash, a sound sting or a ground decal) that starts on the first anticipation frame, and a damage window that begins only after it; drive the timings from data per attack, and scale anticipation by difficulty rather than enemy damage alone.

- **Unity:** Keep the phase times in the attack data, switch the hitbox from them on the fixed step, and scale the clip to fit them, so retiming keeps both in sync. Use Animation Events or Timeline signals only for the flash and the sound.
- **Unreal:** Anim Notify States mark the anticipation and active windows on the montage, while the ability keeps the timing that counts; Gameplay Cues for the flash and sound; Gameplay Ability System tags to limit simultaneous attackers.
- **Godot:** run the phases in _physics_process and use AnimationPlayer tracks for the tell. If a track must switch the hitbox, set callback_mode_process to Physics, because the default follows the render rate; an attack-token autoload limits concurrent attackers.

## Traps

Wind-ups shorter than reaction time (under ~250 ms) for avoidable attacks. Tells that are the same color or sound as normal idle animation. Several enemies attacking at once with no attack-token limit. Telegraph and hitbox out of sync after animation retiming. Off-screen attacks with no audio cue.

## In VR

Attacks can come from any direction and the player's body is the hitbox, so add spatial audio tells and peripheral cues for attacks outside the view, and give longer wind-ups because physical dodges are slower than a button.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Anatomy of an Enemy Attack in Dark Souls 3](https://www.gamedeveloper.com/game-platforms/anatomy-of-an-enemy-attack-in-dark-souls-3) (Jerry Zhang, 2022). Takes one enemy attack apart into opening pose, signal and strike, with the time each one gives the player.
- [Principles of traditional animation applied to 3D computer animation](https://doi.org/10.1145/37402.37407) (John Lasseter, 1987). Anticipation, staging, squash-and-stretch and timing, explained for 3D; anticipation is the animator's word for a telegraph.
- [A feature-integration theory of attention](https://doi.org/10.1016/0010-0285(80)90005-5) (Anne M. Treisman, Garry Gelade, 1980). Single features (color, motion, orientation) pop out in parallel; combinations need serial attention. This is why a tell should differ in one strong feature.
- [Factors influencing the latency of simple reaction time](https://doi.org/10.3389/fnhum.2015.00131) (David L. Woods, John M. Wyma, E. William Yund, Timothy J. Herron, Bruce Reed, 2015). Calibrated reaction-time test on 1,469 adults: mean visual simple RT of 213 ms after correcting for hardware delay, slower with age.
  - Verified fact: Mean simple reaction time to a visual target was 231 ms in 1,469 adults of 18 to 65, or 213 ms once the delay of the hardware is taken out. It rose by about 0.55 ms for every year of age.
- [Attention and Visual Memory in Visualization and Computer Graphics](https://doi.org/10.1109/TVCG.2011.127) (Christopher G. Healey, James T. Enns, 2012). Survey of pre-attentive features and change blindness, with practical rules for what the eye notices in a busy scene.
- [Game AI Pro: Collected Wisdom of Game AI Professionals](http://www.gameaipro.com/) (Steve Rabin (ed.), 2013, Ch. 28 Beyond the Kung-Fu Circle: A Flexible System for Managing NPC Attacks). Limiting how many enemies attack at once so each attack can be read and answered.
- [Master of the Katana: Melee Combat in 'Ghost of Tsushima'](https://www.youtube.com/watch?v=1ih5BxnJu2I) (Chris Zimmerman (Sucker Punch), 2021, Minutes 5 to 9 and 22 to 24). Wind-ups set against human reaction time, and how several enemies attack without an unfair hit.

Shipped games:

- **DOOM (2016)**: Dropping regenerating health and cover, and making health and ammo come from enemies, pushes players toward danger instead of away from it. [Embracing Push Forward Combat in 'DOOM'](https://gdcvault.com/play/1024940/Embracing-Push-Forward-Combat-in)
- **Cuphead**: Play the fight with block art first, lock attack timing while the drawings are rough, make each wind-up change shape, color and perspective, and play 24 fps drawings inside a 60 fps game. [Cuphead's Animation Process and Philosophy](https://www.youtube.com/watch?v=RmGb-jU3uVQ)
- **Devil May Cry 5**: Success need not be all or nothing: the exact frame still pays the full charge, a near try pays part of it, and after a death the player chooses how much to spend on health. [Devil May Cry 5: Creating a Standout Action Game](https://www.youtube.com/watch?v=CWi5gjxdh4o)
