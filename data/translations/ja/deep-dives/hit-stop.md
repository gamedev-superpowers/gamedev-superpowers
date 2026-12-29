## ヒットストップと 100 ms の予算

アクションゲームの剣の一振りは速く、刃は 2 から 3 フレームで敵を横切ります。60 fps では 33 から 50 ms です。二つが触れたフレームは 17 ms 続きます。==ヒットストップ==（ヒットラグ、ヒットポーズとも呼ばれます）は、接触の瞬間に攻撃側と対象を止めて、プレイヤーにそれを見せます。Masahiro Sakurai は、ゲームデザインの動画シリーズの冒頭でこれを取り上げました。Jonasson と Purho も、講演「Juice It or Lose It」で、ブロック崩しのボールを重く感じさせるために同じ手法を使いました。

止まっている間、プレイヤーのキャラクターは反応しません。そのため、止めるたびに ==遅延の予算== を払います。これは、プレイヤーが待たされたと気づくまでに経ってもよい時間のことです。

### 100 ms はどこから来るか

Jakob Nielsen は、限界を約 0.1 秒としています。それまでの応答は即座に感じられます。それを過ぎると、人は待たされていることに気づきます。速いゲームは、ヒットストップより前に、もうこの時間の一部を使っています：

| 段階 | 60 fps での大まかなコスト（自分で計測してください） |
| --- | --- |
| 入力の読み取りとゲームの更新 | 8 から 17 ms |
| 描画と表示のキュー | 17 から 33 ms |
| モニターの走査と画素の応答 | 5 から 15 ms |
| ゲームが反応するまでの、これらすべて | 30 から 65 ms |

止めると、攻撃側が次に行動できるまでの時間が増えます。上の段階に 50 ms かかり、止めた時間が 120 ms なら、ボタンを時間どおりに押していても、次の攻撃は命中から少なくとも 170 ms 後に始まります。そのため止める時間は短く、軽い攻撃は重い攻撃より短く止めます：

| 攻撃 | 止める時間 | 60 fps でのフレーム数 |
| --- | --- | --- |
| 軽いジャブ、連打 | 0 から 50 ms | 0 から 3 |
| 通常の攻撃 | 60 から 80 ms | 4 から 5 |
| 重い攻撃、とどめの一撃 | 100 から 120 ms | 6 から 7 |
| パリィや KO の瞬間 | 最大 200 ms、一度だけ | 12 |

長い停止は、どうせプレイヤーが動くことを期待されていない瞬間のためのものです。例えば戦いの終わりなどです。

### 規則 1：戦う二人だけを止める

最初に思いつくのは、グローバルな時間のスケールを 0 にすることです。すると、スケールされた時間を使うものすべてが止まります。停止を終わらせるべきタイマー、入力バッファ、カメラの揺れ、パーティクル、インターフェースも含みます。代わりに、戦う者それぞれに ==ローカルな一時停止== を与え、見せるためだけのものは実時間で動かしてください：

- 止める：攻撃側と対象のアニメーション、移動、攻撃のタイマー。
- 動かす：入力、パーティクル、音、カメラの揺れ、インターフェース、そして必要なら他のキャラクター。
- 対象だけで動かす：一、二ピクセルの震え。こうすると、誰も停止を処理の遅れと取り違えません。

### 規則 2：一番長い停止が有効で、上限がある

一フレームで八つのペレットが当たるショットガンは、八回止めるべきではありません。停止は足すのではなく `max(current, new)` で組み合わせ、上限を設けてください。そうすると、何度も当たる攻撃や広範囲の攻撃は、いちばん重い一撃と同じくらい重く感じられ、ゲームが止まり続けることもありません。

### 規則 3：溜めた入力は停止中に古くならない

ヒットを決めたプレイヤーが、停止中に次の攻撃を押すと、それが出ることを期待します。入力バッファが実時間で古くなると、120 ms の停止は 150 ms のバッファのほとんどを食い尽くし、最初の攻撃が終わるころには押した入力は消えています。バッファは、ファイター自身の時計で古くなるようにしてください。その時計は停止中に止まります。あるいは、停止の長さだけバッファを長くしてください。

### 三つの規則をすべて使うスクリプト

この Node.js のスクリプトは三つの規則をすべて実行し、バッファが実時間で古くなるとどうなるかを示します：

```js
// Hit stop as a per-fighter local pause. Run: node hitstop.js
const STEP = 1 / 60;
const MAX_PAUSE = 0.12;          // budget cap for any single freeze, in seconds
const BUFFER = 0.15;             // how long a press is remembered
const ATTACK = 0.20;             // attack length on the fighter's own clock

function fighter(bufferClock) {
  return { bufferClock, pause: 0, t: 0, attackT: -1, buffered: null, bufferAge: 0, shake: 0, log: [] };
}

// strength 0..1 -> 50..120 ms; overlapping hits keep the longest pause, never the sum
function applyHitStop(f, strength) {
  f.pause = Math.min(MAX_PAUSE, Math.max(f.pause, 0.05 + 0.07 * strength));
  f.shake = Math.max(f.shake, 2 + 4 * strength);   // pixels of tremble, drawn on real time
}

function update(f, realDt, pressed) {
  if (pressed) { f.buffered = pressed; f.bufferAge = 0; }   // input is read every frame
  f.shake = Math.max(0, f.shake - realDt * 40);           // cosmetic effects never pause
  const frozen = f.pause > 0;
  if (f.buffered && (f.bufferClock === 'real' || !frozen) && (f.bufferAge += realDt) > BUFFER) f.buffered = null;
  if (frozen) { f.pause = Math.max(0, f.pause - realDt); return; }
  f.t += realDt;                                          // the fighter's local clock
  if (f.attackT >= 0 && (f.attackT += realDt) > ATTACK) f.attackT = -1;
  if (f.attackT < 0 && f.buffered) { f.log.push(`${f.buffered} at ${Math.round(f.t * 1000)} ms`); f.attackT = 0; f.buffered = null; }
}

// a heavy hit lands on frame 8; the player presses the next attack two frames into the freeze
for (const clock of ['real', 'local']) {
  const hero = fighter(clock);
  update(hero, STEP, 'slash1');
  for (let i = 0; i < 40; i++) {
    if (i === 8) applyHitStop(hero, 1);
    update(hero, STEP, i === 10 ? 'slash2' : null);
  }
  console.log(`buffer on ${clock} time: ${hero.log.join(', ')}`);
}

// a shotgun lands 8 pellets in one frame
const target = fighter('local');
for (let k = 0; k < 8; k++) applyHitStop(target, 0.3);
console.log(`8 pellets: pause ${Math.round(target.pause * 1000)} ms (summing would give ${Math.round(8 * (0.05 + 0.07 * 0.3) * 1000)} ms)`);
```
```plain
攻撃が当たった瞬間に、ファイターを少しの間止めます。そのため攻撃が重く感じられます。ほかのものはすべて動き続けます。

1. 攻撃は、その強さに応じて 50 から 120 ms の一時停止を設定します。いくつかの攻撃が同時に当たったら、一番長いものが有効です。それらを足すことはありません。
2. 一時停止の間、そのファイターの時計は止まります。揺れは続きます。
3. ボタンの押下は一時停止の間も読み取られ、150 ms の間覚えられます。
4. テストは、同じ二回の押下を二度再生します。一時停止の間に記憶が切れると、二つ目の攻撃は失われます。記憶がファイターと一緒に止まれば、攻撃は出ます。
```

出力：

```text
buffer on real time: slash1 at 17 ms
buffer on local time: slash1 at 17 ms, slash2 at 233 ms
8 pellets: pause 71 ms (summing would give 568 ms)
```

バッファが実時間にあると、二つ目の斬撃は失われます。プレイヤーは時間どおりに押したのに、ゲームはそれを無視します。操作が壊れたように感じられます。バッファがファイターの時計にあると、一つ目の攻撃が終わった直後の最初のフレームで出ます。ショットガンは 71 ms 止まります。足し合わせると、一秒の半分以上になってしまうところです。

### ヒットストップが逆効果になるとき、ほかに衝撃を見せる方法

ヒットストップは、衝撃を見せるいくつかの方法の一つにすぎません。近接戦闘のあるすべてのゲームに合うわけではありません：

- 勢いと物理で動く戦い。例えば方向のある振り、騎乗しての戦い、互いに押し合う刃などです。プレイヤーは一振りの間ずっと武器を目で追っています。途中で止まると距離が判断しにくくなり、遅延のように感じられます。
- 群衆を相手にした速い戦い。広い振りが数フレームごとに誰かに当たります。停止のせいで動きのリズムが途切れます。
- 対戦型のオンラインゲーム。接続のせいで、停止によってパリィや回避のタイミングが、一方のプレイヤーだけ大きく変わってしまうとき。
- VR。ゲームはプレイヤーの実際の手を止められないので、武器がその手から外れてしまいます。

ほかに四つのことが、操作を奪わずに攻撃を重く感じさせます。まずはこれらを見てください：

1. 攻撃側の動き。はっきりした予備動作、速い振り、飛ばすことのできない後隙は、何かに触れる前に重さを見せます（`attack-phases-and-cancel-windows`、`timing-and-spacing`）。
2. 対象の反応。怯み、よろめき、攻撃の方向への押し出しは、力が体に届いたことを示します（`physical-hit-reactions`）。
3. 音。鋭い破裂音の下に低い衝撃音を重ね、ヒットごとに音程を少し変え、背景の音を一瞬下げてください（`sound-variation`、`audio-ducking`）。
4. 方向を示すエフェクト。火花、武器の後ろの軌跡、対象の短い閃光、カメラの小さな揺れなどです（`juice-and-feedback-layers`）。

### オンラインゲーム

ネットワーク対戦では、攻撃側と対象が別々のマシンでシミュレーションされることがあります。片方だけがシミュレーションを止めると、ヒットのたびに二つのずれが停止の長さだけ広がります。解決策は二つあります。停止を、両側が全く同じ方法で実行するシミュレーションの一部にすることです。ロールバックを使う格闘ゲームでは一般的です。あるいは、見た目だけを止めることです。つまりアニメーションと揺れだけを止め、シミュレーションは動かし続けて、アニメーションは後から追いつかせます。

### よくある問題

| 症状 | 原因 | 対処 |
| --- | --- | --- |
| ヒットの後にゲームが固まる | 停止のタイマーが、0 になるスケールされた時間を数えている | 停止を実時間で、ファイターごとに数える |
| カメラの揺れが途中で止まる | 揺れがスケールされた時間を使っている | エフェクトはスケールされていない時間で動かす |
| コンボの入力が消える | 停止中に入力バッファが古くなる | バッファをファイター自身の時計で古くする |
| 多段ヒットの攻撃でゲームが止まる | 停止が足されている | 上限付きの `max(current, new)` を使う |
| 重なりのあるフレームごとに停止が再開する | 新しい接触ではなく、重なりによって起動している | ヒットの ID ごとに一度だけ起動する |
| 軽い攻撃と重い攻撃が同じに感じられる | どの停止も同じ長さ | 重さに応じて 50 から 120 ms の間で変える |
| オンラインで二台のマシンの結果が食い違う | 片方だけがシミュレーションを止めた | 両側で同じ停止にするか、見た目だけを止める |

### 出典

- Masahiro Sakurai、[Stop for Big Moments!](https://www.youtube.com/watch?v=OdVkEOzdCPw) と [Eight Hit Stop Techniques](https://www.youtube.com/watch?v=tycbMSjDDLg)
- Martin Jonasson と Petri Purho、「Juice It or Lose It」、GDC Europe 2012：https://www.gdcvault.com/play/1016487/Juice-It-or-Lose
- Jakob Nielsen、「Response Time Limits」、1993：https://www.nngroup.com/articles/response-times-3-important-limits/
- Mark Brown、「Secrets of Game Feel and Juice」、2015：https://www.youtube.com/watch?v=216_5nu4aVQ
