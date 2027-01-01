## Two valid arrivals, one coin

On tick 108, two runners reach coin 3. A worker reports actor 12 first on one run and actor 7 first on another. Both workers recorded the collision correctly. If the game awards the coin as soon as a report arrives, ==the faster worker decides who wins==.

A lock can keep the workers from writing to the same slot. It still lets either worker get there first. In the demo, turn on **Resolve by actor ID** and watch the next finish. Both runs now make the same choice.

## Separate the decision from the report

There are two places where order matters.

- When you **award** a coin, the order can change the score. ==Collect all claims for the tick== before deciding who wins.
- When you **compare** two runs, the order can change the bytes you read even if the scores agree. Use a consistent field order and sort the players by persistent ID.

This game awards each coin to the smallest eligible ID on a tie. That rule is easy to test, though it favors the same player on every tie. A game could instead give priority to the player who lost the previous tie. In that case the previous winner becomes part of the saved state.

## Try every order of three reports

Run this with Python 3. One worker saw actor 7 touch two coins. Another saw actor 12 reach one of them. Three reports have six possible arrival orders. ==Each should produce the same scores==.

```python
from itertools import permutations
from struct import Struct

ROW = Struct("<II")  # player ID, score
claims = [(3, 12), (3, 7), (4, 7)]

def resolve(events, players, stable):
    scores = dict.fromkeys(players, 0)
    winner = {}
    for coin, actor in events:
        if coin not in winner or (stable and actor < winner[coin]):
            winner[coin] = actor
    for actor in winner.values():
        scores[actor] += 1
    return scores

def encode(scores, canonical):
    rows = sorted(scores.items()) if canonical else scores.items()
    return b"".join(ROW.pack(actor, score) for actor, score in rows)

def outcomes(stable, canonical):
    return {
        encode(resolve(events, players, stable), canonical)
        for events in permutations(claims)
        for players in [(7, 12), (12, 7)]
    }

assert resolve(claims, [7, 12], True) == {7: 2, 12: 0}
print(len(outcomes(False, True)))
print(len(outcomes(True, False)))
print(len(outcomes(True, True)))
```
```plain
Two players reach a coin at the same moment. Every computer has to give it to the same one, even if the news arrives in a different order.

1. Try every order in which three grabs can arrive, and both orders in which the players can be listed.
2. With "first come, first served", the winner depends on the order. If the player with the lowest number wins, it does not.
3. The result is also written down in a fixed order. Otherwise two equal results would look different.
4. The program counts how many different results come out. It is 2 without the first rule, 2 without the second, and 1 with both.
```

The output is **2, 2, 1**. In the first test there are two winners for the contested coin across the runs. In the second, the same player wins every time but the rows are sometimes reversed. Only the third produces one result in one byte order.

This shortcut works because every eligible runner can win any number of coins and adding points is independent of award order. If picking up the first coin fills the last inventory slot, you also need a stable order for resolving the coins themselves.

## Choose what to log

The example writes two 32-bit values per player with a fixed byte order. At 100 players and 60 ticks per second, keeping those rows costs 48,000 bytes per second, or 2.88 MB per minute, before any positions or timers. A four-byte check per tick would occupy just 240 bytes per second. Such a ==state hash== is small, but computing it still requires reading the fields.

When a check fails, ==compare the named fields== from the original run and the replay. If the scores agree, inspect the next piece of state that could affect play. A random stream can already be one draw ahead while every position on screen still matches. A compact check can miss a difference if two states give the same value or if you left the changed field out.

## Define which runs must agree

Start with a fresh world, the same build and the same input sequence. ==Reverse the order of the entities== and vary the number of workers. Then change the display rate while keeping simulation ticks fixed. If you support playback on another CPU or compiler, run the recording there too.

Box2D provides a useful example. Its falling-hinges test compares the step when the bodies go to sleep and a hash of their final transforms. Two runs can settle into the same pose at different times. Recording both measurements catches a failure that either one alone could miss.
