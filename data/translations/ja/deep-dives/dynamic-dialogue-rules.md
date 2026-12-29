## if の連鎖が機能しなくなる理由

キャラクターがリロードして、何かを言います。最初は一行だけです：

```python
if event == "reload":
    play("cover_me")
```

そのうちライターは、誰が話しているか、どのマップにいるか、どれだけ傷ついているか、何かに襲われているかどうかによって変えたいと言い出します。話者が 4 人、マップが 6 つ、体力が 3 段階、危険があるかないかの二通りだと、一つのイベントにだけで既に 4 × 6 × 3 × 2 = 144 通りの状況があります。144 行を書く人はいません。一般的な行を一つ書き、特別な場合を少し加えます。`if` の連鎖では、特別な場合は正しい順番に並んでいるときだけ働きます。新しい場合を加えるたびに、プログラマーがその場所を探す必要があります。

ルールを使えば、順番の問題はなくなります。一般的な行を一度だけ書き、個別の行に値する状況ごとにルールを一つ足します。古い行は決して編集しません。

## Valve が説明した仕組み

Elan Ruskin は GDC 2012 で、[AI-driven Dynamic Dialog through Fuzzy Pattern Matching](https://cdn.fastly.steamstatic.com/apps/valve/2012/GDC2012_Ruskin_Elan_DynamicDialog.pdf) の中で、この仕組みを説明しました。The Orange Box、Left 4 Dead、Portal、Dota で使われていたものです：

- ==事実== は名前と値の組です。例えば `health` が 57、`map` が swamp です。==クエリ== は、この瞬間についての事実の一覧です。イベント、話者、話者が覚えていること、世界の状態が含まれます。
- ルールは、テストの一覧と応答からなります。テストはすべて通らなければなりません。クエリに存在しない事実へのテストは失敗します。
- ルールの ==スコア== は、そのテストの数です。通ったルールのうち、スコアがいちばん高いものが選ばれます。同点なら無作為に選びます。
- ルールは事実を話者や世界に書き戻せます。必要なら期限も付けられます。
- ルールは、台詞が終わったときに、別のキャラクターや、声の届く範囲にいる全員へ ==フォローアップ== を送れます。

設計はこれで全部です。Ruskin によると、Left 4 Dead のシリーズには一万行を超える台詞があったそうです。

## 実行できるマッチャー

これは、ほかのパッケージを必要としない Python の小さな版です。トークで勧められているとおり、すべてのテストは `low <= x <= high` として保存します。等しい、より大きい、より小さいも同じ比較を使います。文字列は先に数値へ変換します。

```python
import math
import random
from collections import ChainMap, defaultdict

INF = math.inf
_symbols = {}


def sym(value):
    """Strings become numbers once, so every test is lo <= x <= hi."""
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
        self.writes = writes      # (scope, fact, value or function, seconds)
        self.then = then          # (listeners, concept), sent when the line ends
        self.once = once


class Matcher:
    def __init__(self, rules, known_facts):
        self.buckets = defaultdict(list)
        for rule in rules:
            for fact, _, _ in rule.tests:
                if fact not in known_facts:   # a typo would fail in silence
                    raise ValueError(f"{rule.name}: unknown fact {fact!r}")
            self.buckets[rule.who, rule.concept].append(rule)
        for bucket in self.buckets.values():
            bucket.sort(key=lambda r: -len(r.tests))

    def best(self, who, concept, facts):
        """Every rule of the highest passing score."""
        found = []
        for rule in self.buckets.get((who, concept), ()):
            if found and len(rule.tests) < len(found[0].tests):
                break                  # sorted: nothing below can win
            for fact, lo, hi in rule.tests:
                x = facts.get(fact)
                if x is None or not lo <= x <= hi:
                    break              # a missing fact rejects the rule
            else:
                found.append(rule)
        return found

    def why(self, who, concept, facts):
        """The first failed test of every candidate rule."""
        for rule in self.buckets.get((who, concept), ()):
            failed = next(((f, lo, hi) for f, lo, hi in rule.tests
                           if facts.get(f) is None or not lo <= facts[f] <= hi), None)
            if failed:
                fact, lo, hi = failed
                yield f"{rule.name}: {fact} is {facts.get(fact)}, needs {lo} to {hi}"
            else:
                yield f"{rule.name}: passes with {len(rule.tests)} tests"


# Every fact a rule may test, with its value before anything has happened.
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
        self.expiry = []          # (time, table, fact)
        self.pending = []         # (time, listeners, concept, speaker)

    def facts(self, who, event):
        # Walk the sources in order instead of merging them into a new table.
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
            # Matched now, not when the first line started.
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

このコードを `barks.py` として保存し、`python barks.py` で実行します。出力は次のとおりです：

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

台詞は、この例のために作ったものです。キャラクターの名前は Left 4 Dead 2 から借りました。

## 出力が示すこと

具体的なルールは、使い切られるまで一般的なルールに勝ちます。`idle_swamp_start` はテストが四つあり、最初のクエリに勝ちます。`once` と印が付いているので、次に残っている最良のルールは、テストが二つの swamp の行です。

記憶も、ほかの事実と同じく事実からできています。三つのルールが `barrels_seen` を見ていて、最初の二つは再生されると値を増やします。どのルールも、ほかのルールのことは知りません。

全員への呼びかけは、自然に下位のルールへ移ります。コーチには、彼が健康でなければ成立しない台詞があります。彼の体力が 20 まで下がると、その台詞は失敗し、代わりにエリスが答えます。エリスの台詞にはテストがないからです。トークでは、コーチには特定のチームメイト向けの台詞もあります。それらには 30% の無作為なテストが付いているので、頻繁に聞こえすぎないようになっています。

割り込みには、特別なコードは要りません。フォローアップは、最初の台詞が終わったときに、その時点の事実を使ってマッチされます。その頃にはエリスは捕まっています。彼の返事には `in_danger` が 0 であることが必要なので、会話は止まります。取り消すための会話オブジェクトはありません。

誰も話さなかった理由も調べられます。`why` は、各ルールが最初に失敗したテストを示します。Ruskin は、ゲームの実行中に動くデバッグツールを求めています。これはそのうち最も小さく役立つものです。

## コスト

上のマッチャーを、Ryzen 7 5700X と Python 3.14 で計測しました。一つのバケットには、一つのイベントに対する一人の話者のルールが入ります。ほかの作業もコンピューターで行っていたので、各行は数回の実行の範囲を示しています：

| クエリ | 時間 |
| --- | --- |
| テストが 8 個ずつある 50 ルールのバケットを一つ。どれも通らない | 7 から 16 µs |
| 同じバケットで 50 すべてが通る。したがって全テストが実行される | 32 から 41 µs |
| バケットを使わず、10,000 ルールすべて。どれも通らない | 1.4 から 3.3 ms |

テストが 8 個ずつある 10,000 ルールは、テキストと音声を除いて、Python のオブジェクトとして 9 MB のメモリを使いました。

重要なのは言語より、バケットです。最初に `(who, concept)` で探すと、ほとんどのルールを飛ばせます。各バケットはスコア順に並んでいるので、最初に通ったスコアの後で探索を止められます。Ruskin は、バケットあたり約 50 ルール、ルールあたりテスト 8 個のとき、探索は 1 マイクロ秒未満だと報告しています。スライドには使ったハードウェアは書かれていません。また、テストの探索木は、より多くのコードが必要で、Ruskin の経験では速くもならないとして勧めていません。

## 失敗する場合

- 決して通らないルール。事実の名前を綴り間違えると、ルールは毎回失敗し、何も警告しません。そのため、上のマッチャーは読み込み時に知らない名前を拒否します。値の綴り間違い（`"swmap"`）は通り抜けるので、プレイテストでは一度も鳴らなかったルールを記録してください。
- スコアを上げるためだけの余分なテスト。優先度はテストの数で決まるので、いつも真になるテストを一つ足すだけで、そのルールは隣のルールより上に来てしまいます。ライターがそれをし始めたら、ルールごとに個別の優先度を与えてください。
- `once` とセーブデータ。ここでは、使われたルールをマッチャーから削除しています。実際のゲームでは、どれが消えたかを保存し、読み込み後に改めて削除する必要があります。スライドの終わり近くで、Ruskin は台詞ごとに変数を保つのは不器用だと述べ、応答が自分で取り除かれればいいのにと願っています。
- 去っていく話者。フォローアップが、死んだか離れていったキャラクターに届くことがあります。コードはキャストにない名前を飛ばします。ゲームでは、距離も確かめる必要があります。
- 同時に話す二人のキャラクター。`someone_talking` が止めるのは、それをテストするルールだけです。何が重なってよいかは、音声の側に独自のルールを、優先度付きで持たせてください。
- ルールの中の文章。文章そのものではなく台詞の ID を保存してください。翻訳や音声ファイルには、変わらないものが必要だからです。
- プレイヤーが進め方を決める会話。選択肢と順序があるので、会話スクリプトとして書いて読む方が簡単です（レッスン「ダイアログスクリプト」を参照してください）。ルールは、ゲームの出来事に応答する発言のためのものです。
