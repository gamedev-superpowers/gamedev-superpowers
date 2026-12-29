## 一フレームでラウンドが決まる

格闘ゲームは毎秒 60 フレームで動くので、一フレームは 16.7 ms です。多くの技は 2〜4 フレームの間にしか反撃できません。では、二人のプレイヤーがインターネットで 80 ms 離れているとします。相手の一フレーム分の入力は、およそ 5 フレーム遅れて届きます。

これに対処する方法は二つあります。

1. 待つ。相手の入力がわかってから、そのフレームをシミュレーションします。これが==遅延ベースのネットコード==です。
2. 推測する。今シミュレーションし、推測が外れたら過去を修復します。これが==ロールバックネットコード==です。

待つ方法は、両方のプレイヤーの入力を同じフレーム数だけ遅らせるので、両方のマシンが同じものをシミュレーションできます。5 フレームの遅延では、どのジャブも押してから 83 ms 後に出ます。遅延は ping によっても変わるので、プレイヤーが体で覚えたタイミングが通用しなくなります。ロールバックでは、自分の入力がすぐに表示され、相手の遅延は隠されます。

---

## 推測がうまくいく理由

プレイヤーは毎フレーム入力を変えません。前進を 20 フレーム押し続け、しゃがみを 30 フレーム続け、あるいはボタンを一度押すだけです。だから最も単純な推測、つまり相手は最後にわかった入力と同じことを続けている、というものは、ほとんどのフレームで正しいのです。外れたときは、本当の入力がわからなかったフレームをやり直す必要があります。

```text
frame:        100 101 102 103 104 105 106
real remote:   →   →   →   ↓   ↓   ↓   ↓      (しゃがみは 103 で始まる)
predicted:     →   →   →   →   →   →          (最後にわかったのは →)
arrives at:   105 106 107 108 109 110 111     (5 フレーム遅れ)

フレーム 108 で 103 の入力が届く: ↓ ≠ →
  -> フレーム 103 の保存された状態を読み込む
  -> 103..107 を再シミュレーション。103 は本当の ↓、その後は新しい推測の ↓
  -> 108 から、何事もなかったかのように続ける
```

やり直されるフレームは、表示されることがありません。表示されるのは、修正された現在だけです。5 フレームでしゃがみがわずかしか変わらなければ、プレイヤーには小さな補正しか見えません。推測が一つの攻撃全体を隠していたなら、相手は攻撃の途中に飛び込んできたように見えます。だからロールバックのあるゲームでも、1〜3 フレームの==入力遅延==を加えるのが普通です。ロールバックを短くできるからです。

---

## シミュレーションに必要なもの

ロールバックは、シミュレーションが次の条件を満たすときにしか機能しません。

| シミュレーションに必要なこと | 理由 | 必要なもの |
| --- | --- | --- |
| 決定的であること | 同じ入力が両方のマシンで同じ結果を生まなければ、ロールバック後にずれていきます | 固定のタイムステップ、整数または固定小数点、既知のシードからの乱数、常に同じ順序で読まれるリスト |
| 保存と読み込みが安いこと | スナップショットは毎フレーム取られ、ロールバックのたびに読み込まれます | 素の配列と構造体。NetherRealm は状態の保存と復元に 1〜2 人年を費やし、ポインタを直す代わりにメモリコピーとバッファの入れ替えに頼りました |
| ステップが安いこと | 描画されるフレームごとに、最大 *N* 回の余分なステップが必要になることがあります | 8 フレームの窓があるなら、一ステップはフレームのおよそ 1/9 |
| 音と映像から切り離されていること | 再シミュレーションされたとき、音やパーティクルが再び始まってはいけません | 効果は確定したフレームから開始するか、各効果に ID を付けて一度だけ再生します |

NetherRealm は、この話題について GDC 2018 で講演しました。そのタイトル *8 Frames in 16ms* は、『Mortal Kombat』と『Injustice 2』の予算を示しています。16 ms で 8 フレームです。

---

## 完全なロールバックのループ

これは、二人用のゲームのためのロールバックの核を Python で書いたものです。シミュレーションは、整数だけを使う小さな格闘ゲームで、デモが動かしているものと同じです。入力はビットマスクです。1 は左、2 は右、4 は攻撃です。

```python
from dataclasses import dataclass, field

def step(s, a, b):
    """決定的な整数シミュレーション：s = [x1, cd1, hp1, x2, cd2, hp2, hit1, hit2]。"""
    s = s[:]
    for p, inp in ((0, a), (1, b)):
        o = p * 3
        move = (1 if inp & 2 else 0) - (1 if inp & 1 else 0)
        if s[o + 1] < 18:
            s[o] = max(40, min(600, s[o] + move * 3))
        if s[o + 1] > 0:
            s[o + 1] -= 1
        elif inp & 4:
            s[o + 1] = 30
        if s[o + 1] == 0:
            s[6 + p] = 0
    if s[3] - s[0] < 36:                      # 二人の距離を保つ
        m = (s[0] + s[3]) // 2
        s[0], s[3] = m - 18, m + 18
    for p in (0, 1):
        o, e = p * 3, (1 - p) * 3
        active = 20 <= s[o + 1] <= 24
        if active and not s[6 + p] and s[3] - s[0] < 76:
            s[6 + p] = 1
            s[e + 2] = s[e + 2] - 1 if s[e + 2] > 1 else 10
            s[e] += -14 if p else 14
    return s

@dataclass
class Rollback:
    delay: int                                 # ローカル入力の遅延（フレーム単位）
    window: int = 8                            # 巻き戻してよい最大フレーム数
    frame: int = 0
    state: list = field(default_factory=lambda: [220, 0, 10, 420, 0, 10, 0, 0])
    saved: dict = field(default_factory=dict)  # フレーム -> そのフレーム開始時の状態
    local: dict = field(default_factory=dict)  # フレーム -> ローカル入力（遅延済み）
    used: dict = field(default_factory=dict)   # フレーム -> シミュレーションに使った相手の入力
    remote: dict = field(default_factory=dict) # フレーム -> 確定した相手の入力
    last_confirmed: int = -1
    rollbacks: int = 0

    def guess(self, f):
        if f in self.remote:
            return self.remote[f]
        return self.remote.get(self.last_confirmed, 0)   # 最後に確定した入力を繰り返す

    def receive(self, f, inp):
        """相手のフレーム f の入力が届いたときに呼ばれる。"""
        self.remote[f] = inp
        while self.last_confirmed + 1 in self.remote:
            self.last_confirmed += 1

    def can_advance(self):
        return self.frame - self.last_confirmed <= self.window   # 超えていれば一フレーム待つ

    def advance(self, pressed_now):
        self.local[self.frame + self.delay] = pressed_now
        # 1. 推測が外れていた最も古いフレームを探す
        wrong = [f for f, r in self.remote.items()
                 if f < self.frame and f in self.used and self.used[f] != r]
        if wrong:
            start = min(wrong)
            s = self.saved[start]
            for f in range(start, self.frame):            # 2. 現在まで再シミュレーション
                self.saved[f] = s
                self.used[f] = self.guess(f)
                s = step(s, self.local.get(f, 0), self.used[f])
            self.state = s
            self.rollbacks += 1
        # 3. 新しいフレームをシミュレーション
        self.saved[self.frame] = self.state
        self.used[self.frame] = self.guess(self.frame)
        self.state = step(self.state, self.local.get(self.frame, 0), self.used[self.frame])
        self.frame += 1
        # 4. もう二度と巻き戻せないものを捨てる
        for f in [f for f in self.saved if f < self.frame - self.window - 2]:
            del self.saved[f]
```
```plain
ネットワークを待たずに進む、二人用の小さな格闘ゲームです。

1. ルールは整数だけを使うので、両方のコンピュータが同じ結果を得ます。
2. 自分のボタンは数フレーム遅れて反映されます。それが相手に届く時間を作ります。
3. 相手のボタンがまだ届いていなければ、これまでと同じことを続けると推測して、進めます。各フレームのコピーを保存します。
4. 本物のボタンが届き、推測が外れていたら、そのフレームへ戻り、今までの全部を再び進めます。プレイヤーに見えるのは結果だけです。
5. 相手が 8 フレーム以上遅れていたら、待ちます。戻るには古すぎるコピーは削除します。
```

テストは、レイテンシのある模擬の相手と対戦します。確定したフレームごとに、状態を、最初から全入力を知っていたシミュレーションと比べます。

```python
import random

def opponent(f):                       # 各入力を約 14 フレーム保持
    random.seed(f // 14)
    return random.choice([0, 1, 2, 4, 5, 6])

def me(f):
    random.seed(10_000 + f // 20)
    return random.choice([0, 1, 2, 4, 5, 6])

LATENCY, DELAY = 5, 2                  # フレーム
rb = Rollback(delay=DELAY)
truth = [220, 0, 10, 420, 0, 10, 0, 0]
truth_at = {}
for F in range(3000):
    arrived = F - LATENCY + DELAY      # 相手も自分の入力を DELAY だけ遅らせる
    if arrived >= 0:
        rb.receive(arrived, opponent(arrived))
    truth_at[F] = truth
    rb.advance(me(F))
    truth = step(truth, rb.local.get(F, 0), opponent(F))
    c = rb.last_confirmed
    if c >= 0 and c + 1 in rb.saved and c + 1 in truth_at:
        assert rb.saved[c + 1] == truth_at[c + 1], F
print("rollbacks:", rb.rollbacks, "state matched at every confirmed frame")
```
```plain
相手のすべてのボタンが届くまで 5 フレームかかる、3,000 フレームのテストです。もう一つのゲームのコピーは、すべてのボタンを一度に受け取るので、真実を知っています。もう変わらないフレームはすべて、このコピーと一致しなければなりません。
```

レイテンシが 5 フレーム、入力遅延が 2 フレームなら、推測されるのは 3 フレームだけです。したがって、3 フレームを超えて戻るロールバックは起きません。

---

## 入力遅延を選ぶ

入力遅延の 1 フレームは、推測する 1 フレームが減ることを意味します。片道 5 フレーム（約 83 ms）のレイテンシに対するトレードオフは次の表のとおりです。

| 入力遅延 | 推測するフレーム | 自分の入力 | 見える最大の補正 |
| --- | --- | --- | --- |
| 0 | 5 | すぐに | 相手が 5 フレーム分の動きだけ飛ぶ |
| 2 | 3 | 33 ms 後、ほとんど気づかれない | 3 フレーム |
| 5 | 0 | 83 ms 後、重い | なし（遅延ベース） |

ロールバックのあるほとんどのゲームは 1〜3 フレームを選び、その設定をプレイヤーに見せます。測定した ping に合わせて変えるゲームもあります。それでロールバックは短く保てますが、遅延は常に同じとは限らなくなり、競技プレイヤーは普通、固定値を好みます。

---

## よくある間違い

- **ロールバック後にマシンがずれる。** 再シミュレーションされたフレームが、最初とは別の結果になります。保存された状態の外側の何かが変わったからです。静的変数、保存されていた物理計算の結果、保存されなかった乱数生成器、別の順序で読まれたハッシュマップなどがありえます。確定したフレームごとにチェックサムを交換し、最初に食い違ったものを記録してください。
- **効果が二度再生される。** フレーム 103 で始まったヒットの火花が、ロールバックでフレーム 103 が再シミュレーションされ、もう一つ開始されます。効果は確定したフレームから開始するか、各効果に ID（フレームと発生源）を付け、すでに再生された ID を飛ばしてください。
- **ロールバックが長くなりすぎる。** 回線が悪いと、ゲームはプロセッサが時間内にシミュレーションできる以上のフレームをやり直すことになり、画面がカクつきます。窓を制限し、窓がいっぱいになったら一フレーム止めてください。
- **片方のマシンが先に進みすぎる。** すると、そちらは常にもう一方より多くのフレームを推測しなければなりません。どちらがどれだけ先かを比べ、GGPO のように、速いほうを時々一フレーム遅らせてください。
- **浮動小数点数は丸め方が違う。** タイムステップを固定していても、別のコンパイラやプロセッサは末尾の桁が違う値を出すことがあります。格闘ゲームは、試合に影響するすべてに、整数か固定小数点を使うのが普通です。

---

## いつ使い、いつ使わないか

格闘ゲーム、プラットフォーム型の格闘ゲーム、プレイヤー数の少ないスポーツやレースに向いています。二台のマシンが直接つながり、入力が小さく、状態がコンパクトなゲームにも合います。

プレイヤーが多いとき、大きな物理世界があるとき、数千のユニットがあるときには使わないでください。それらすべてを保存し、毎フレーム再シミュレーションするのは高くつきすぎます。最後の判定をサーバーが持つ予測、または入力遅延つきの決定的ロックステップを使ってください。

---

## 出典

- Tony Cannon, *GGPO: Good Game, Peace Out Rollback Network SDK*（オープンソース）: https://github.com/pond3r/ggpo
- Michael Stallone, *8 Frames in 16ms: Rollback Networking in Mortal Kombat and Injustice 2*, GDC 2018: https://www.gdcvault.com/play/1025471/8-Frames-in-16ms-Rollback
- Edgegap, この講演を数字つきでまとめた記事: https://edgegap.com/blog/game-backend-deep-dive-mortal-kombat-x-injustice-2-rollback
- Infil, *Netcode [p1]: Fightin' Words*, 2020: https://words.infil.net/w02-netcode.html
- Glenn Fiedler, *Deterministic Lockstep*: https://gafferongames.com/post/deterministic_lockstep/
- Glenn Fiedler, *Floating Point Determinism*: https://gafferongames.com/post/floating_point_determinism/
