## 賢さを失ったスケルトン

ある変更が ==Sea of Thieves== に入ると、物陰に隠れた瞬間にスケルトンがプレイヤーを見失うようになりました。プログラマーは提出前に、何も隠れる場所のない開けたテストレベルで彼らを確かめていました。テスターも、おかしな点には気づきませんでした。数週間後、プレイヤーたちは、スケルトンの攻撃性が下がったように感じると書き込みました。そのころには、バグと原因のあいだに何千もの別の変更が挟まっていました。

Robert Masella は、この話を [Rare の GDC 2019 の講演](https://media.gdcvault.com/gdc2019/presentations/Masella_Robert_AutomatedTestingOf.pdf) で語りました。最初に浮かぶ「もっと注意深く遊べばいい」という考えは、規模が大きくなると通用しません。すべての変更を、昔どう感じたかを覚えている人が、あらゆる場所で遊ばなければならないからです。テストは覚えています。状況を組み立て、本物のゲームを動かし、絶対に変わってはいけない一点を確かめます。

## 失敗しうる最小のテストを選ぶ

| 大きさ | 作るもの | 向いている用途 | Rare では |
| --- | --- | --- | --- |
| ==ユニットテスト== | 一つの関数またはクラス | ダメージの合計、インベントリのルール、セーブの往復 | 約 0.1 s |
| アクターテスト | テストが動かす少数のゲームオブジェクト | 光の中で状態が変わる影のスケルトン | マップなしで、本物のコンポーネントを使ってコードを動かした |
| ==インテグレーションテスト== | 機能を遊ぶ小さなマップ | 舵まで歩く、使う、船が曲がる | 通常約 20 s |

選ぶ前に計算してください。講演で示された Sea of Thieves のスイートには、ユニットテストが 5,290 個、インテグレーションテストが 1,260 個ありました。上の時間で計算すると、ユニットテストは一台のマシンで 9 分未満、インテグレーションテストは 7 時間になります。Rare は一つの変更を一時間未満で確かめることを目指しましたが、テストが遅くなると、開発者が半日も順番待ちするのを見ました。彼らの答えは真ん中の行でした。機能の主な道筋は、マップの中で一度だけテストします。失敗や端のケースは、アクターテストで確かめます。インテグレーションテスト一つにつき、アクターテストを約 12 個動かしていました。

## ゲームとそのテスト

これはジャンプ、穴、==コヨーテタイム==の猶予を持つ、最小限のプラットフォーマーとそのテストです。`jumptests.py` という名前で保存し、`python jumptests.py` で実行します。Python 3.7 以降が必要で、ほかは要りません。

```python
"""小さなプラットフォーマーとそのテスト。実行：python jumptests.py"""
from dataclasses import dataclass, field

DT = 1 / 60  # 固定ステップ：同じ入力なら、どのマシンでも同じ実行になる


@dataclass
class Tuning:
    run_speed: float = 6.0    # m/s
    jump_speed: float = 9.0   # m/s
    gravity: float = 30.0     # m/s^2
    coyote: float = 0.10      # 足場を離れてから、ジャンプがまだ有効な秒数


@dataclass
class Game:
    """x = 4 まで地面、幅 2 m の穴、x = 6 から再び地面。"""
    tune: Tuning = field(default_factory=Tuning)
    x: float = 0.0
    y: float = 0.0
    vy: float = 0.0
    frame: int = 0
    air_time: float = 0.0
    jumped: bool = False
    was_down: bool = False
    held: set = field(default_factory=set)

    def floor_here(self):
        return self.x < 4.0 or self.x >= 6.0

    @property
    def grounded(self):
        return self.y == 0.0 and self.floor_here()

    @property
    def dead(self):
        return self.y < -3.0

    def step(self):
        old_x, old_y = self.x, self.y
        if "right" in self.held:
            self.x += self.tune.run_speed * DT
        down = "jump" in self.held
        can_jump = not self.jumped and (self.grounded or self.air_time <= self.tune.coyote)
        if down and not self.was_down and can_jump:
            self.vy, self.jumped = self.tune.jump_speed, True
        self.was_down = down
        if not self.grounded or self.vy > 0:
            self.vy -= self.tune.gravity * DT
            self.y += self.vy * DT
        if self.floor_here() and old_y >= 0.0 >= self.y:
            self.y, self.vy, self.jumped = 0.0, 0.0, False
        elif self.floor_here() and self.y < 0.0:
            self.x = old_x  # 穴の向こう側の壁
        self.air_time = 0.0 if self.grounded else self.air_time + DT
        self.frame += 1


# ---- テストの補助 -------------------------------------------------------

def run_until(game, done, timeout=600):
    """done(game) が真になるまで進める。決まった時間は待たない。"""
    for _ in range(timeout):
        if done(game):
            return
        game.step()
    raise AssertionError(f"timed out: frame {game.frame}, x {game.x:.2f}, y {game.y:.2f}")


def run_frames(game, count):
    for _ in range(count):
        game.step()


def landed_or_dead(game):
    return game.dead or (game.grounded and game.x >= 6.0)


def jump_late(tune, late):
    """右へ走り、足場を離れ、その `late` フレーム後にジャンプを押す。"""
    game = Game(tune)
    game.held = {"right"}
    run_until(game, lambda g: not g.grounded)
    run_frames(game, late)
    game.held = {"right", "jump"}
    run_until(game, landed_or_dead)
    return game


# ---- テスト：それぞれが自分のゲームを作る ----------------------------------

def test_jump_height_fits_the_level(tune):
    game, highest = Game(tune), 0.0
    game.held = {"jump"}
    game.step()
    while not game.grounded:
        highest = max(highest, game.y)
        game.step()
    # レベル設計では、足場は 1.2 m まで、壁は 1.5 m からと約束している
    assert 1.2 <= highest <= 1.5, f"jump reaches {highest:.2f} m"


def test_press_just_after_the_ledge_still_jumps(tune):
    game = jump_late(tune, late=4)
    assert not game.dead, f"fell at x {game.x:.2f}"


def test_press_long_after_the_ledge_falls(tune):
    game = jump_late(tune, late=12)
    assert game.dead, "jumped from thin air"


def test_same_inputs_same_run(tune):
    def trace():
        game, seen = Game(tune), []
        # 時刻ではなくフレーム番号で記録する
        script = {0: {"right"}, 36: {"right", "jump"}, 40: {"right"}}
        for frame in range(120):
            game.held = script.get(frame, game.held)
            game.step()
            seen.append((game.x, game.y, game.vy))
        return seen
    assert trace() == trace()


TESTS = [value for name, value in list(globals().items()) if name.startswith("test_")]


def run_all(tune):
    failures = []
    for test in TESTS:
        try:
            test(tune)
        except AssertionError as error:
            failures.append(f"  FAIL {test.__name__}: {error}")
    return failures


if __name__ == "__main__":
    import sys
    failures = run_all(Tuning())
    print(f"shipping values: {len(TESTS) - len(failures)}/{len(TESTS)} pass", *failures, sep="\n")
    # わざとゲームを壊す：下の変更はどれも検出されなければならない
    for change in ({"coyote": 0.0}, {"coyote": 0.5}, {"jump_speed": 7.0}, {"jump_speed": 12.0}):
        caught = run_all(Tuning(**change))
        print(f"{change}:", *(caught or ["  NOT CAUGHT"]), sep="\n")
    sys.exit(1 if failures else 0)
```

出力は次のとおりです：

```text
shipping values: 4/4 pass
{'coyote': 0.0}:
  FAIL test_press_just_after_the_ledge_still_jumps: fell at x 6.00
{'coyote': 0.5}:
  FAIL test_press_long_after_the_ledge_falls: jumped from thin air
{'jump_speed': 7.0}:
  FAIL test_jump_height_fits_the_level: jump reaches 0.76 m
{'jump_speed': 12.0}:
  FAIL test_jump_height_fits_the_level: jump reaches 2.30 m
```

出力の後半は、多くの人が読み飛ばす部分です。一度も失敗したことのないテストは、失敗できることを示していません。ルールを壊し、正しいテストが赤くなって、直せるメッセージが出るのを確かめてから、元に戻してください。バグを直すときは、新しいテストを先に古いコードで動かしてください。

## テストを確かなものにする理由

**結果を検証します。** 「プレイヤーは向こう側で生きている」は、ジャンプのコードを書き直しても生き残ります。「フレーム 44 で `air_time` が 0.0667」は生き残りません。Rare の講演では、この罠が説明されています。テストが同じフレームで船の舵を回して確かめると、リファクタリングで回転の適用が一フレーム遅れ、舵は今も動くのにテストは失敗します。

**設計の数値はテストに書きます。** `1.2 <= highest <= 1.5` は、レベルが作られた目的から来ています。期待される高さを `jump_speed` から計算すると、打ち込んだどんな値とも一致してしまい、何も捕まえられません。

**待ちは出来事で終わります。** `run_until` は、出来事が起きた瞬間に止まり、余裕のある上限を過ぎると失敗します。決まった時間の待ちは、遅いマシンでは短すぎ、速いマシンでは無駄になります。[Riot の League of Legends のテスト](https://www.riotgames.com/en/news/automated-testing-league-legends) は、初期のスリープがテストをハードウェアに依存させたため、テストライブラリからすべての sleep を取り除きました。

**時間、偶然、入力を固定します。** 固定ステップ、シード付きの乱数、フレーム番号で保存した入力により、失敗は何度でも再現します。[Retro City Rampage](https://www.gdcvault.com/play/1021826/Automated-Testing-and-Instant-Replays) はこれを土台にしています。記録した入力と決定的なエンジンにより、ビルドごとに自分で遊んでくれるのです。それを壊すものについては、リプレイと決定性のレッスンを見てください。

**各テストは自分の世界を作ります。** 共有された状態は、一つの失敗を十個にし、結果を実行順に依存させます。静的変数、シングルトン、ディスクに残ったセーブファイルに注意してください。

## エンジンでの同じ考え方

| エンジン | ツール | ウィンドウなしで実行 |
| --- | --- | --- |
| Unity | Test Framework：`[Test]`、`[UnityTest]`、`InputTestFixture` | `Unity.exe -runTests -batchmode -projectPath . -testPlatform PlayMode -testResults results.xml` |
| Unreal | Automation テスト、latent コマンド、Functional Test アクター | `UnrealEditor-Cmd.exe MyGame.uproject -ExecCmds="Automation RunTests MyGame; Quit" -unattended -nullrhi` |
| Godot | GUT、gdUnit4、またはプローブシーン | `godot --headless --path . -s addons/gut/gut_cmdln.gd -gdir=res://test -gexit` |

三つの罠は、どれも半日を費やすものです。Unity では、テスト実行に `-quit` を付けると、テストが終わる前にエディターが閉じます。Godot では、`Input.action_press` は `Input.is_action_pressed` の結果を変えますが、`_input` は呼びません。イベントを受け取るコードには `Input.parse_input_event` を使ってください。`-nullrhi` のように描画がない状態では、画面に何が映るかはテストできません。

このプラグインの `game-verify` スキルには、各エンジンとウェブゲーム向けのプローブがあります。ウェブゲームは、開発ビルドで自分の状態とステップ関数を公開し、Playwright から動かせます。

## ランダムに失敗するテスト

==不安定なテスト（flaky test）==は、同じコードで成功したり失敗したりします。テストがないより高くつきます。人々は赤を「もう一度実行」の意味だと覚え、次の本当の失敗も同じ扱いを受けるからです。

Rare のビルドシステムは、失敗したテストを一度だけ再試行しました。もう一度失敗したらビルドは赤になります。失敗し続けるテストは隔離されました。隔離されたテストは実行されますが、誰もブロックせず、作者に通知が行きます。時間内に誰も直さなければ、削除されました。[Martin Fowler の助言](https://martinfowler.com/articles/nonDeterminism.html) は、隔離できるテストの数に上限を付けることを加えています。隔離が、カバレッジが消えていく場所にならないようにするためです。

再試行は不安定なテストを隠すだけで、直しはしません。固定の待ち、共有された状態、時計、シードのない乱数を探してください。ゲームのほうが悪いこともあります。三十回に一回失敗する競合は、三十人に一人のプレイヤーにも同じように起きます。

## 費用と、できないこと

Rare の話は、代償について率直です。テストには、書く時間と実行するためのインフラが要ります。面白さを探している最中は作業を遅くします。そのためチームは、テストなしで別のブランチにプロトタイプを作りました。また、スイートは悪いアニメーション、濁った音、正しいけれど退屈なジャンプを見ません。それは人間がやります。

報告された成果：ビルドの検証にかかる時間は、Kinect Sports Rivals では 10 日から Sea of Thieves では 1.5 日に減り、専任のテストチームは 50 人から 17 人になりました。これは二つの異なるゲームと、変わった仕事の進め方の結果です。一つのスタジオの結果として読み、約束とは受け取らないでください。

## デバッグのための問い

1. テストは単独では通るのに、全体の実行では失敗します。先に動いたどのテストが、何を残したのか？
2. スイートは緑なのに、本物のゲームではジャンプが壊れています。テストは何を飛ばしたのか：入力マップ、物理ステップ、本物のレベルのどれか？
3. タイムアウトを伸ばしたら、テストは失敗しなくなりました。遅かったのか、それとも時々まったく起きなかったのか？
4. 一つの数値の変更で、三十のテストが失敗します。そのうち、設計が約束したことを述べているのはどれか？
