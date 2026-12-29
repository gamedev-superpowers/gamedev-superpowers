## 为什么 if 链不再好用

一个角色换弹时会说一句话。起初只是一行：

```python
if event == "reload":
    play("cover_me")
```

接着，编剧希望这句台词取决于是谁在说话、在哪张地图上、受了多重的伤，以及是否有东西在攻击他。只要有 4 个说话的人、6 张地图、3 个血量等级，以及有危险或没有危险两种情况，一个事件就已经有 4 × 6 × 3 × 2 = 144 种情境。没有人会写 144 行代码。你会写一条通用的规则，再加上几个特例；而在 `if` 链中，特例只有放在正确的顺序上才能生效。每加一个新的特例，都需要程序员去找到那个位置。

规则系统去掉了顺序。你只需写一次通用的台词，为每一种值得单独说一句的情境添加一条规则，而且永远不必修改旧的规则。

## Valve 描述过的系统

Elan Ruskin 在 GDC 2012 上的演讲 [AI-driven Dynamic Dialog through Fuzzy Pattern Matching](https://cdn.fastly.steamstatic.com/apps/valve/2012/GDC2012_Ruskin_Elan_DynamicDialog.pdf) 中介绍了这个系统。它被用于 The Orange Box、Left 4 Dead、Portal 和 Dota：

- 一条事实由名字和值组成：`health` 为 57，`map` 为 swamp。==查询（query）==是此刻关于事实的一个列表：事件、说话的人、说话者记得的内容，以及世界的状态。
- 一条规则由一组测试和一句台词组成。所有测试都必须通过。对查询中不存在的事实进行测试，会直接失败。
- 规则的==分数（score）==就是它的测试数量。在所有通过的规则中，分数最高者胜出；若并列，则随机选择。
- 规则可以把事实写回去，写给说话者或写给世界，如果需要，还可以设置过期时间。
- 规则的台词说完之后，可以向另一个角色，或者向听得见的所有人，发送一个==后续（follow-up）==。

整个设计就是这些。Ruskin 说，Left 4 Dead 系列的对白超过了一万行。

## 一个可以运行的匹配器

下面是一个用 Python 写的小版本，不需要任何其他包。按照演讲的建议，每个测试都存为 `low <= x <= high`。相等、大于和小于都使用同一种比较方式。字符串会先转换为数字。

```python
import math
import random
from collections import ChainMap, defaultdict

INF = math.inf
_symbols = {}


def sym(value):
    """字符串只转换一次为数字，这样每个测试都是 lo <= x <= hi。"""
    if isinstance(value, str):
        return _symbols.setdefault(value, len(_symbols) + 1)
    return int(value)


def eq(v):
    return (sym(v), sym(v))


def at_least(v):
    return (v, INF)


def above(v):
    return (math.nextafter(v, INF), INF)


def below(v):
    return (-INF, math.nextafter(v, -INF))


class Rule:
    def __init__(self, name, who, concept, line, when=None,
                 writes=(), then=None, once=False):
        self.name, self.who, self.concept, self.line = name, who, concept, line
        self.tests = tuple((k, lo, hi) for k, (lo, hi) in (when or {}).items())
        self.writes = writes      # (范围, 事实, 值或函数, 秒数)
        self.then = then          # (听者, 概念)，在台词结束时发送
        self.once = once


class Matcher:
    def __init__(self, rules, known_facts):
        self.buckets = defaultdict(list)
        for rule in rules:
            for fact, _, _ in rule.tests:
                if fact not in known_facts:   # 拼写错误会悄无声息地失败
                    raise ValueError(f"{rule.name}: unknown fact {fact!r}")
            self.buckets[rule.who, rule.concept].append(rule)
        for bucket in self.buckets.values():
            bucket.sort(key=lambda r: -len(r.tests))

    def best(self, who, concept, facts):
        """所有通过的、分数最高的规则。"""
        found = []
        for rule in self.buckets.get((who, concept), ()):
            if found and len(rule.tests) < len(found[0].tests):
                break                  # 已排序：之后的规则都不可能获胜
            for fact, lo, hi in rule.tests:
                x = facts.get(fact)
                if x is None or not lo <= x <= hi:
                    break              # 缺少事实，规则即被拒绝
            else:
                found.append(rule)
        return found

    def why(self, who, concept, facts):
        """每条候选规则中第一个失败的测试。"""
        for rule in self.buckets.get((who, concept), ()):
            failed = next(((f, lo, hi) for f, lo, hi in rule.tests
                           if facts.get(f) is None or not lo <= facts[f] <= hi), None)
            if failed:
                fact, lo, hi = failed
                yield f"{rule.name}: {fact} is {facts.get(fact)}, needs {lo} to {hi}"
            else:
                yield f"{rule.name}: passes with {len(rule.tests)} tests"


# 规则可能测试的每个事实，以及在任何事情发生之前的值。
DEFAULTS = {"map": 0, "area": 0, "survivors": 4, "health": 100, "in_danger": 0,
            "from": 0, "roll": 0, "barrels_seen": 0, "someone_talking": 0}

LINE_SECONDS = 2.0


class Scene:
    def __init__(self, matcher, cast, world, seed=1):
        self.matcher = matcher
        self.rng = random.Random(seed)
        self.now = 0.0
        self.world = {k: sym(v) for k, v in world.items()}
        self.world_memory = {}
        self.cast = {who: {k: sym(v) for k, v in f.items()} for who, f in cast.items()}
        self.memory = {who: {} for who in cast}
        self.expiry = []          # (时间, 表, 事实)
        self.pending = []         # (时间, 听者, 概念, 说话者)

    def facts(self, who, event):
        # 按顺序逐个查找各个来源，而不是把它们合并到一张新表中。
        return ChainMap(event, self.memory[who], self.cast[who],
                        self.world_memory, self.world, DEFAULTS)

    def say(self, listeners, concept, **event):
        event = {k: sym(v) for k, v in event.items()}
        event["roll"] = self.rng.randrange(100)
        matches = [(rule, who) for who in listeners if who in self.cast
                   for rule in self.matcher.best(who, concept, self.facts(who, event))]
        if not matches:
            print(f"{self.now:5.1f}  ({concept}: nobody has a line)")
            return None
        top = max(len(rule.tests) for rule, _ in matches)
        rule, who = self.rng.choice([m for m in matches if len(m[0].tests) == top])
        print(f"{self.now:5.1f}  {who:6} {rule.line:44} [{rule.name}, {top}]")

        for scope, fact, value, seconds in rule.writes:
            table = self.memory[who] if scope == "me" else self.world_memory
            old = table.get(fact, DEFAULTS.get(fact, 0))
            table[fact] = value(old) if callable(value) else sym(value)
            if seconds:
                self.expiry.append((self.now + seconds, table, fact))
        if rule.once:
            self.matcher.buckets[rule.who, rule.concept].remove(rule)
        if rule.then:
            self.pending.append((self.now + LINE_SECONDS, *rule.then, who))
        return rule

    def advance(self, seconds):
        self.now += seconds
        for item in [e for e in self.expiry if e[0] <= self.now]:
            self.expiry.remove(item)
            item[1].pop(item[2], None)
        for item in [p for p in self.pending if p[0] <= self.now]:
            self.pending.remove(item)
            _, listeners, concept, speaker = item
            # 在此刻匹配，而不是在第一句台词开始的时候。
            self.say(listeners, concept, **{"from": speaker})


ALL = ("nick", "coach", "ellis")

RULES = [
    Rule("idle", "nick", "idle", "I hate this.",
         {"someone_talking": eq(0)}),
    Rule("idle_swamp", "nick", "idle", "This swamp is ruining my suit.",
         {"someone_talking": eq(0), "map": eq("swamp")}),
    Rule("idle_swamp_start", "nick", "idle", "Who parks a plane in a swamp?",
         {"someone_talking": eq(0), "map": eq("swamp"), "area": eq("start"),
          "survivors": at_least(3)},
         writes=[("world", "someone_talking", 1, 4.0)],
         then=(("ellis",), "swamp_talk"), once=True),

    Rule("ellis_swamp", "ellis", "swamp_talk", "I knew a guy who lived in one.",
         {"from": eq("nick"), "in_danger": eq(0)},
         then=(("nick",), "swamp_answer")),
    Rule("nick_answer", "nick", "swamp_answer", "Of course you did.",
         {"from": eq("ellis"), "in_danger": eq(0)}),

    Rule("barrel_first", "nick", "see_barrel", "Barrel. Stay away from it.",
         {"barrels_seen": eq(0)},
         writes=[("me", "barrels_seen", lambda n: n + 1, None)]),
    Rule("barrel_again", "nick", "see_barrel", "Another barrel.",
         {"barrels_seen": eq(1)},
         writes=[("me", "barrels_seen", lambda n: n + 1, None)]),
    Rule("barrel_fed_up", "nick", "see_barrel", "Who keeps leaving these here?",
         {"barrels_seen": at_least(2)}),

    Rule("ellis_hurt", "ellis", "ally_hurt", "Hang in there, man."),
    Rule("coach_hurt", "coach", "ally_hurt", "Come on, you got this.",
         {"health": above(50)}),
    Rule("coach_hurt_nick", "coach", "ally_hurt", "Up, Nick. That suit can wait.",
         {"health": above(50), "from": eq("nick"), "roll": below(30)}),
]


def demo():
    matcher = Matcher(RULES, DEFAULTS)
    cast = {"nick": {"health": 90}, "coach": {"health": 100}, "ellis": {"health": 80}}
    scene = Scene(matcher, cast, {"map": "swamp", "area": "start", "survivors": 3})

    print("-- the most specific rule wins, then the two talk")
    scene.say(("nick",), "idle")
    scene.advance(2.0)
    scene.advance(2.0)
    scene.advance(2.0)
    scene.say(("nick",), "idle")

    print("-- memory: the same event, three answers")
    for _ in range(3):
        scene.say(("nick",), "see_barrel")
        scene.advance(5.0)

    print("-- an open call: the best line among those nearby")
    scene.say(("coach", "ellis"), "ally_hurt", **{"from": "nick"})
    scene.cast["coach"]["health"] = 20
    scene.say(("coach", "ellis"), "ally_hurt", **{"from": "nick"})

    print("-- interrupted: Ellis is grabbed while Nick is still talking")
    matcher = Matcher(RULES, DEFAULTS)
    scene = Scene(matcher, cast, {"map": "swamp", "area": "start", "survivors": 3})
    scene.say(("nick",), "idle")
    scene.cast["ellis"]["in_danger"] = 1
    scene.advance(2.0)

    print("-- why did Ellis stay quiet?")
    for text in matcher.why("ellis", "swamp_talk",
                            scene.facts("ellis", {"from": sym("nick")})):
        print("      ", text)


if __name__ == "__main__":
    demo()
```

把它保存为 `barks.py`，然后运行 `python barks.py`。输出如下：

```
-- the most specific rule wins, then the two talk
  0.0  nick   Who parks a plane in a swamp?                [idle_swamp_start, 4]
  2.0  ellis  I knew a guy who lived in one.               [ellis_swamp, 2]
  4.0  nick   Of course you did.                           [nick_answer, 2]
  6.0  nick   This swamp is ruining my suit.               [idle_swamp, 2]
-- memory: the same event, three answers
  6.0  nick   Barrel. Stay away from it.                   [barrel_first, 1]
 11.0  nick   Another barrel.                              [barrel_again, 1]
 16.0  nick   Who keeps leaving these here?                [barrel_fed_up, 1]
-- an open call: the best line among those nearby
 21.0  coach  Come on, you got this.                       [coach_hurt, 1]
 21.0  ellis  Hang in there, man.                          [ellis_hurt, 0]
-- interrupted: Ellis is grabbed while Nick is still talking
  0.0  nick   Who parks a plane in a swamp?                [idle_swamp_start, 4]
  2.0  (swamp_talk: nobody has a line)
-- why did Ellis stay quiet?
       ellis_swamp: in_danger is 1, needs 0 to 0
```

这些台词是为这个示例编造的。角色的名字借用自 Left 4 Dead 2。

## 输出说明了什么

一条具体的规则会胜过一条通用的规则，直到它被用完为止。`idle_swamp_start` 有四个测试，赢得了第一次查询。它被标记为 `once`，所以下一次，两个测试的沼泽台词就成了剩下的最佳选择。

记忆和其他事实一样，也是由事实组成的。三条规则都在读取 `barrels_seen`，其中前两条在播放时会增加它的值。没有任何一条规则知道其他规则的存在。

面向所有人的呼叫会自动回落。Coach 的一条台词要求他身体健康。当他的血量降到 20 时，这条台词失败，于是由 Ellis 回答，因为他的台词没有任何测试。在演讲中，Coach 还有针对特定队友的台词。这些台词带有一个 30% 的随机测试，所以不会听得太频繁。

打断不需要额外的代码。后续台词会在第一句台词结束时，根据当时的事实进行匹配。那时 Ellis 已经被抓住了。他的回应需要 `in_danger` 为 0，所以对话就停止了。没有需要取消的对话对象。

你可以查出为什么没有人说话。`why` 会指出每条规则第一个失败的测试。Ruskin 希望有能在游戏运行时工作的调试工具，而这是其中最小、但有用的一个。

## 它的代价

我们在 Ryzen 7 5700X 上用 Python 3.14 对上面的匹配器做了计时。一个桶（bucket）保存某一个说话者对于某一个事件的全部规则。这台电脑同时还在做其他工作，所以每一行给出的是几次运行的范围：

| 查询 | 耗时 |
| --- | --- |
| 一个桶，包含 50 条规则，每条 8 个测试，全部不通过 | 7 到 16 µs |
| 同一个桶，50 条规则全部通过，因此每个测试都要运行 | 32 到 41 µs |
| 全部 10,000 条规则，没有分桶，全部不通过 | 1.4 到 3.3 ms |

10,000 条规则，每条 8 个测试，作为 Python 对象占用了 9 MB 内存，不包括文本和音频。

分桶比语言本身更重要。先按 `(who, concept)` 查找，几乎能跳过全部规则。每个桶按分数排序，所以搜索可以在第一个通过的分数处停止。Ruskin 报告说，在每个桶约 50 条规则、每条规则 8 个测试的情况下，一次查找耗时不到一微秒。幻灯片没有注明硬件。他还建议不要对测试建立搜索树，因为那需要更多代码，而根据 Ruskin 的经验，它并不更快。

## 它会在哪里出错

- 永远无法通过的规则。事实名称拼错时，规则每次都会失败，而且没有任何提示。这就是上面的匹配器在加载时会拒绝未知名称的原因。拼错的值（比如 `"swmap"`）仍然会通过，所以在试玩中要记录那些从未触发过的规则。
- 只为提高分数而添加的额外测试。优先级就是测试的数量，所以再多一个永远为真的测试，就能让一条规则超过它的邻居。如果编剧开始这样做，就应当为每条规则单独设定优先级。
- `once` 与存档。这里，用过的规则会从匹配器中删除。真正的游戏必须保存哪些规则已经失效，并在读档之后再次删除它们。在幻灯片的末尾，Ruskin 认为为每一行台词保留一个变量很笨拙，并希望台词能够自行移除。
- 离开的说话者。后续台词可能会送到一个已经死亡或已经走开的角色那里。代码会跳过不在 cast 中的名字。你的游戏还需要检查距离。
- 两个角色同时说话。`someone_talking` 只会阻止那些测试它的规则。应当为音频系统单独设定一条规则，说明哪些台词可以重叠，并给出优先级。
- 规则中的文本。应存储台词的 ID，而不是句子本身，因为翻译和语音文件需要一个保持不变的东西。
- 由玩家引导的对话。它有选项和顺序，所以更适合写成对话脚本，也更容易阅读（参见课程“对话脚本”）。规则只适用于回应游戏状态的语音。
