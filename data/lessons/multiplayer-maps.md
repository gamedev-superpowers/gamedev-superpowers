## Three questions a map has to answer

Who gets there first, who can see whom, and what happens once real people play. The first two ==you can measure in gray boxes== on your own. The third needs matches.

## Arrival times

Take every place the teams will fight over: objectives, doorways, bridges, high ground. For each, get the ==path length== from both spawns along the navigation mesh and divide by run speed.

```python
for point in contested_points:
    a = path_length(attack_spawn, point) / run_speed
    d = path_length(defend_spawn, point) / run_speed
    print(point.name, f"attack {a:.1f} s  defend {d:.1f} s  defenders lead {a - d:+.1f} s")
```

Then run each route yourself with a stopwatch. The calculation ignores jumps, ladders, speed abilities and everything else players use to cheat the map.

Read the table as a story of each round. A point the defenders reach first can be set up and held. A point both reach together becomes a brawl. A point the attackers reach first makes the defenders attack it back. Any of these can be right, ==as long as you chose it==.

Splash Damage wanted 8 to 12 seconds from spawning to an objective on Dirty Bomb. 343 Industries kept standards for the time from one objective to another on Halo, to leave players a breather after dying without making them hunt for someone to fight. Both are answers for one game. Halo 4's maps grew because everyone in it could sprint.

## Sightlines

Sample places a player can stand, at eye height, and cast a ray between each pair.

```python
samples = points_on_navmesh(spacing=2.0, height=eye_height)
for a in samples:
    a.long_views = sum(1 for b in samples
                       if distance(a, b) > longest_intended_range and ray_is_clear(a, b))
```

Color the map by `long_views`. The bright cells are your sniper spots, planned or not. For each one, decide what it costs to use it: ==how exposed the shooter is==, and whether there is a way to reach them that they cannot watch.

Designers at Respawn watched early tests for the distance at which people stopped to shoot, and checked whether the overlooks were used or too strong. That catches what the ray cast cannot: a view that exists but nobody takes, or one that everybody takes.

## Ways in and around

==A position with one way in== belongs to whoever holds it. 343's Kynan Pearson wanted three entrances to any area a team could defend. Just as important is how defenders move between objectives. Riot's first version of Fracture left them a single rotation path, through their own spawn, and after planting, attackers could often trap them there. Adding a safer rotation was the breakthrough.

## Matches

Log, for every death: where the victim stood, where the shooter stood, the weapon, the time since each spawned and which side won. Plot the sides separately. On a mirrored map, the difference between the two plots is what to look at.

==Small numbers mislead.== A cell with 20 deaths can easily show 15 or 25 next week with no change at all, so wait for differences much larger than that before moving a wall. Split by skill level as well: a long view that beginners never notice can decide every match between experts.

Watch the footage for the spots that stand out. When Bungie saw deaths on Valhalla skewing toward one base, the fix was to the terrain.

## When the data disagrees with you

In a study of single-player shooter levels, Kenneth Hullett built choke points, arenas and other patterns to have particular effects and recorded what players did. Some did what was intended and others did not: choke points meant to raise tension did not raise it. ==Write down what you expect a change to do== before you play it, so that you can tell.

## Casual and competitive

Hi-Rez put gray-box Paladins maps in a public test queue. Andrew Yoder's conclusion afterwards was that competitive play asked for a strict formula, and that the maps which broke it were fun gimmicks that would have made terrible competitive maps. Yoder also felt the team had left many non-competitive players behind while redesigning for speed. ==Say which audience a map is for== before you tune it.
