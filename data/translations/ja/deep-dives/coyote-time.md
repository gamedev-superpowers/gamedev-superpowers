## 正確な接地判定が不自然に感じられる理由

いちばん単純なジャンプ判定は、二つのことを聞きます。ジャンプボタンが今押されたか、そしてキャラクターが地面に接しているか、です。

```cpp
if (justPressedJump && isGrounded) {
    vy = JUMP_VELOCITY;
}
```

誰かにこれを一分ほど遊んでもらうと、「ジャンプボタンが効かない」という声が聞こえてきます。

ボタンは効いています。ただ、押すのが遅すぎたのです。理由は人の反応にあります。

- 健康な成人が見えたものに反応するには、約 213 ms かかります（[Woods et al., 2015](https://doi.org/10.3389/fnhum.2015.00131)）。つまり、端が見えてから押したのでは間に合いません。プレイヤーは先読みして押します。
- 60 fps では、一フレームは 16.67 ms しかありません。
- 崖に向かって走るプレイヤーは、端のぎりぎりでジャンプしたいと思っています。押すのが 2 から 5 フレーム（33 から 83 ms）遅れると、足はもう地面を離れています。
- 上の判定はその押しを無視するので、キャラクターは穴へ落ちてしまいます。

==コヨーテタイム== では、キャラクターが崖を歩いて出た後も、短い時間だけジャンプを受け付けます。典型的には 80 から 120 ms です。名前は、ワイリー・コヨーテに由来します。彼は細い空中をしばらく走り続けてから落ちます。

---

## 一つのコントローラーでのコヨーテタイムと入力バッファリング

コヨーテタイムは、キャラクターが崖を離れた後に押しが少し遅れた場合に役立ちます。==入力バッファリング== は、足が地面に着く直前に押しが少し早すぎた場合に役立ちます。

両方とも、同じ小さなコントローラーに収まります。カウントダウンするタイマーが二つあり、数えるのはフレームではなく秒です。

```cpp
struct JumpController {
    static constexpr float COYOTE_TIME  = 0.11f; // 110 ms grace after walking off ledge
    static constexpr float BUFFER_TIME  = 0.10f; // 100 ms memory before landing
    static constexpr float JUMP_SPEED   = 11.5f;
    static constexpr float CUT_MULT     = 0.50f; // release jump early for short hop

    float coyoteTimer = 0.0f;
    float bufferTimer = 0.0f;
    bool  wasJumping  = false;
    bool  cutReady    = false; // this jump may still be cut short

    void step(float dt, bool grounded, bool jumpPressed, bool jumpHeld, float& vy) {
        // 1. Refresh coyote timer only while grounded and not on the takeoff frame.
        if (grounded && !wasJumping) {
            coyoteTimer = COYOTE_TIME;
        } else {
            coyoteTimer = std::max(0.0f, coyoteTimer - dt);
        }

        // 2. Refresh jump buffer on a fresh button edge.
        if (jumpPressed) {
            bufferTimer = BUFFER_TIME;
        } else {
            bufferTimer = std::max(0.0f, bufferTimer - dt);
        }

        // 3. Jump if both windows are open, then close both.
        if (bufferTimer > 0.0f && coyoteTimer > 0.0f) {
            vy = JUMP_SPEED;
            coyoteTimer = 0.0f; // no second jump during the coyote window
            bufferTimer = 0.0f; // no second jump from the same press
            wasJumping  = true;
            cutReady    = true;
        }

        // 4. Clear takeoff lock once upward velocity separates from floor
        if (!grounded || vy <= 0.0f) {
            wasJumping = false;
        }

        // 5. Variable jump height: letting go while rising trims upward speed, once per jump
        if (cutReady && !jumpHeld && vy > 0.0f) {
            vy *= CUT_MULT;
            cutReady = false;
        }
    }
};
```
```plain
小さなタイミングのずれを許す、二つのカウントダウンでできたジャンプです。

1. 一つ目は、地面に立っている間は満タンになっています。崖を歩いて出ると、110 ms の間動きます。
2. 二つ目は、ジャンプを押すと始まり、100 ms 動きます。
3. どちらも切れていなければジャンプします。そして両方を 0 にするので、一回の押しでジャンプは一回だけになります。
4. 上昇中にボタンを離すと、速度は半分になり、ジャンプは短くなります。これはジャンプ一回につき一度だけ起こります。
```

---

## 典型的な値

| 設定 | 典型的な範囲 | 短すぎると | 長すぎると |
| --- | --- | --- | --- |
| コヨーテの猶予 | 80 から 120 ms（60 Hz で 5 から 7 フレーム） | ジャンプが失敗し、プレイヤーはコントローラーのせいにする | 空中からジャンプしたように見える |
| ジャンプのバッファ | 80 から 120 ms（60 Hz で 5 から 7 フレーム） | 連続したジャンプの一部が失敗する | プレイヤーが気を変えた後にキャラクターが跳ねる |

Celeste はコヨーテの猶予に約 100 ms（60 Hz で 6 フレーム）を使っています。また、頭が軽く当たる角では、キャラクターを角から押し出す補正（コーナー補正）も行い、ジャンプの頂点では重力を半分にします。

> [!WARNING] ちらつく接地判定を隠さない
> プレイヤーが斜面やタイルの継ぎ目に立つとジャンプが失われるなら、接地判定がステップごとに `true` と `false` を行き来している可能性が高いです。まずそれを直してください。例えば、短く下方向へキャストし、地面の急さに上限を設けます。コヨーテタイムはバグを隠すだけで、誰かが急な坂を歩いて降りた時点で再び表に出てきます。

---

## よくある間違い

- ジャンプした後にタイマーを動かし続ける。キャラクターがジャンプしたとき `coyoteTimer` を 0 にしないと、100 ms 以内の二回目のタップで空中での二回目のジャンプができてしまいます。
- ジャンプの最初のフレームで接地判定を信用する。そのフレームでは、キャラクターがまだ上へ動いていないことが多く、`grounded` が `true` のままなので、`coyoteTimer` が再び満たされてしまいます。`wasJumping` のようなフラグを使うか、`vy <= 0` を確かめてください。
- フレーム数で数える。`coyoteFrames = 6` は、60 Hz では 100 ms ですが、144 Hz では 42 ms、30 Hz では 200 ms になります。代わりに `dt` を引いてください。
- 空中の最初のフレームで落下のポーズに切り替える。そうすると、許されたジャンプが間違いのように見えてしまいます。走りのポーズを 2 から 3 フレーム、またはキャラクターが小さな上限より速く落ちるまで保ってください。
