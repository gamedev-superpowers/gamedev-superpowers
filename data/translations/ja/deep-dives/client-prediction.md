## サーバーを待つと感覚がおかしい理由

競技性のあるマルチプレイヤーゲームでは、何が真実かをサーバーが決めなければなりません。さもないと、改造されたクライアントを使うプレイヤーが瞬間移動したり、壁をすり抜けたりできてしまいます。

最も単純なループは次のとおりです：

1. クライアントは `D`（右へ移動）が押されたのを見て、その入力をサーバーへ送る。
2. サーバーがそれをシミュレートし、新しい位置を送り返す。
3. クライアントはそこにキャラクターを描く。

サーバーへの往復、==ラウンドトリップ時間==（RTT）は、よく 100 ms かかります。このループでは、キーを押すたびに、何も起きない 6 フレームが続きます。キャラクターは重く、いつも少し遅れて感じられます。

---

## 今予測し、サーバーが答えたら補正する

==クライアント側予測==は、キーが押された瞬間に、移動のコードをクライアントで動かします。サーバーが実行するのとまったく同じコードです。すべての入力にも、一ずつ増える番号、その `tick` が付き、両者が同じ瞬間について話せるようにします：

```text
クライアントのタイムライン（RTT 100 ms、60 Hz のティック）：
  tick 100: 右を押す -> ローカルで予測 -> Cmd(100) を送信  [リングバッファに保存]
  tick 101: 右を押したまま -> ローカルで予測 -> Cmd(101) を送信
  ...
  tick 106: サーバーの返事：「Cmd(100) のあとの確定状態は S_100」
            1. S_100 を、保存しておいた予測 P_100 と比べる。
            2. イプシロン以内で一致？ 何もしない。
            3. 食い違い（たとえば別のプレイヤーにぶつかられた）？
               状態を S_100 に巻き戻し、Cmd(101..106) を一フレームで再生する。
```

あるティックに対するサーバーの答えが届くと、クライアントはそれを自分の予測と比べます。二つが違えば、サーバーの状態へ戻り、後の入力を再生し直します。このステップは==再調整==と呼ばれます。自分のキャラクターはすぐに反応し、最後の判断はサーバーが持ちます。

---

## 二つのリングバッファを使うコード

クライアントは、最後の 1,024 個の入力と、それぞれの後に予測した状態を保持します。どちらのリストもリングバッファで、満杯になると先頭から書き直します。`simulateMove` は両側で同じ関数です。`onServerAck` が比べ、戻り、再生します。補正は絵を飛ばしてしまうので、その距離は `visualErrorOffset` に入れ、絵は数フレームかけて追いつきます。

```cpp
struct InputCmd {
    uint32_t tick;
    float    moveX, moveY;
    bool     jump;
};

struct PlayerState {
    float x, y, vx, vy;
    bool  grounded;
};

// クライアントとサーバーは、どちらもこの関数でコンパイルされる。
PlayerState simulateMove(PlayerState s, const InputCmd& cmd, float dt) {
    s.vx = cmd.moveX * 6.0f;
    if (cmd.jump && s.grounded) { s.vy = 8.5f; s.grounded = false; }
    s.vy -= 22.0f * dt;
    s.x  += s.vx * dt;
    s.y  += s.vy * dt;
    if (s.y <= 0.0f) { s.y = 0.0f; s.vy = 0.0f; s.grounded = true; }
    return s;
}

static constexpr uint32_t BUF_SIZE = 1024; // 60 Hz で約 17 秒
InputCmd    cmdRing[BUF_SIZE];
PlayerState stateRing[BUF_SIZE];
uint32_t    clientTick = 0;
PlayerState currentState{};
Vec2        visualErrorOffset{0, 0}; // 描画される位置に足され、毎フレーム縮む

void onClientTick(const InputCmd& rawInput, float dt) {
    ++clientTick;
    InputCmd cmd = rawInput;
    cmd.tick = clientTick;

    // 1. 直ちに予測し、入力と予測した状態の両方を保存する
    currentState = simulateMove(currentState, cmd, dt);
    cmdRing[clientTick % BUF_SIZE]   = cmd;
    stateRing[clientTick % BUF_SIZE] = currentState;

    sendToServer(cmd);
}

void onServerAck(uint32_t ackTick, PlayerState authState, float dt) {
    if (ackTick > clientTick || clientTick - ackTick >= BUF_SIZE) return;

    const PlayerState& predicted = stateRing[ackTick % BUF_SIZE];
    float dx = authState.x - predicted.x;
    float dy = authState.y - predicted.y;
    if (dx * dx + dy * dy < 1e-4f) return; // 予測は正しかった

    // 2. 予測の外れ：シミュレーションを合わせる前に、見た目のオフセットを記録する
    PlayerState oldRendered = currentState;

    // 3. サーバーの状態へ戻り、まだ答えられていない入力をすべて再生する
    PlayerState replayed = authState;
    stateRing[ackTick % BUF_SIZE] = replayed;
    for (uint32_t t = ackTick + 1; t <= clientTick; ++t) {
        replayed = simulateMove(replayed, cmdRing[t % BUF_SIZE], dt);
        stateRing[t % BUF_SIZE] = replayed;
    }
    currentState = replayed;

    // 4. 小さな補正は混ぜて隠す
    float errX = oldRendered.x - currentState.x;
    float errY = oldRendered.y - currentState.y;
    if (errX * errX + errY * errY < 4.0f) { // 2 m 未満：なめらかにならす
        visualErrorOffset.x += errX;
        visualErrorOffset.y += errY;
    } else {
        visualErrorOffset = {0, 0}; // なめらかに混ぜるには遠すぎるので、飛ぶ
    }
}
```
```plain
サーバーを待たずに、自分のキャラクターをすぐに動かし、サーバーがそれに同意しない場合は補正します。

1. 移動の規則は一つの関数です。あなたのコンピュータとサーバーは、同じものを実行します。
2. キーを押すと、あなたのコンピュータがすぐにキャラクターを動かします。キーと結果を記録し、キーをサーバーへ送ります。
3. 少し後で、サーバーはその時点であなたがどこにいたかを答えます。記録と一致すれば、何も起きません。
4. 一致しなければ、サーバーの答えへ戻り、そこから後のすべてのキーをもう一度再生します。
5. 2 m 未満の補正は隠されます。絵が正しい場所へ滑っていきます。それより大きい補正は飛びます。
```

---

## 予測が外れる理由

ときどき補正が入るのは普通です。すべての更新でキャラクターが引き戻されると、プレイヤーはラバーバンディングと呼びます。次のいずれかの原因を探してください：

1. 移動のコードかタイムステップが違う。クライアントが可変の `dt` で動き、サーバーが 60 Hz の固定ステップで動くと、ジャンプのたびに食い違います。両側が同じ移動の計算と、同じ固定の `dt` を使う必要があります。
2. サーバーが、クライアントが予測していなかった何かを知っている。たとえばノックバック、動く足場、速度のバフ、スタミナの上限です。同じ方法でクライアントにもシミュレートさせるか、サーバーの答えに一緒に送ってください。`authState` は `x` と `y` だけでなく、速度、接地フラグ、コヨーテタイマー、クールダウンも持たなければなりません。
3. 入力が一つ失われた。`Cmd(102)` が届かなければ、サーバーはティックを一つ飛ばし、別の場所にたどり着きます。UDP は失われたパケットを再送しないので、直近 3〜5 個の入力を毎パケットに入れてください。`InputCmd` は 1 個あたり約 8〜12 バイトで、四個送っても約 40 バイトです。

> [!TIP] 自分は予測し、ほかの人は補間する
> ローカルのプレイヤーは予測できます。どのキーが押されているかわかるからです。ほかの人はわかりません。彼らは少し過去に描かれます。通常は 50〜100 ms 遅れて、常に動いていけるよう既知の位置が二つあるようにします。これはスナップショット補間と呼ばれます。

## よくある間違い

- 再生のあいだにエフェクトがもう一度鳴ること。6 ティックを再生すると、その中のコードがもう一度走り、足音、ジャンプの音、マズルフラッシュもすべて繰り返されます。音と視覚効果は `if (!isReplaying)` の内側に置いてください。
- 2 cm の補正でカメラが飛ぶこと。小さな補正は普通に起きます。たとえば斜面では。そのたびに飛ぶと見ていて不快です。小さな誤差を `visualErrorOffset` に足し、毎フレーム `offset *= exp(-18 * dt)` で縮めてください。これは約 40 ms ごとに半分になります。
- サーバーの答えが移動の状態の一部を欠いていること。`(x, y)` だけを持ち、`(vx, vy, grounded, dashTimer)` がないと、再生はクライアント側の古い速度から始まり、以前より遠くへずれて終わります。
