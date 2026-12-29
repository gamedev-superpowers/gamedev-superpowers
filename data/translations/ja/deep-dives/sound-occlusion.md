## 壁が音に与えること

番兵が、25 cm の厚さのコンクリート壁の後ろ、4 メートル先からライフルを撃ちます。ゲームが音量を 18 dB 下げるだけなら、その銃声は約 30 メートル先の、見通しのよい野原のライフルのように聞こえます。コンクリートの後ろの銃声は違って聞こえます。壁は、低い周波数よりも高い周波数をはるかに強く止めるからです。

- 高い周波数（4〜16 kHz）の波長は 2〜9 cm と短いです。コンクリートはほぼすべてを止めます。
- 低い周波数（60〜250 Hz）の波長は 1.4〜5.7 m と長いです。薄い壁を通り抜け、角を回り込みます。この回り込みを回折と呼びます。

説得力のある実装には四つの部分があります。

1. 高い周波数を取り除くフィルター。耳に自然に聞こえる段階で変化させます。
2. 壁を通る光線に加えて、ドアや窓を通る壁の回り道の経路。
3. 直接音と残響の、別々の制御。
4. 同時にミックスする音の数の上限。そうすれば、アクティブな音が 300 個あっても、オーディオスレッドが一ブロックに与える 10.67 ms に収まります。

---

## ローパスフィルター

ローパスフィルターは低い周波数を通し、高い周波数を弱めます。弱め始める周波数が==カットオフ==です。最も単純な種類は、カットオフより一オクターブ上がるごとに 6 dB ずつ余分に減衰させます。一オクターブは周波数の 2 倍です。フィルターの本では `H(s) = 1 / (1 + s / omega_c)` と書かれ、`omega_c = 2 * pi * f_c` で、`f_c` がカットオフです。

ゲームでは、フィルターはサンプル単位で働きます。通常、毎秒 `f_s = 48,000` 個のサンプルです。`x[n]` が入力のサンプル、`y[n]` が出力のサンプルです。`y[n]` を計算する一般的な方法は二つあります。

1. 最も短い方法は、出力を新しいサンプルの方向へ少しずつ動かします。
   `alpha = 1 - exp(-2 * pi * f_c / f_s)`
   `y[n] = y[n-1] + alpha * (x[n] - y[n-1])`
2. もう一つは TPT フィルター（topology-preserving transform、Zavalishin の記述）です。その記憶を `s` に保ちます。
   `g = tan(pi * min(f_c, 0.49 * f_s) / f_s)`
   `a = g / (1 + g)`
   `v = (x[n] - s) * a;  y[n] = v + s;  s = y[n] + v;`

TPT フィルターは、サンプルごとに加算が一つ余分に必要です。その代わり、カットオフはほぼ 24 kHz まで正確です。24 kHz は、毎秒 48,000 サンプルで表せる最高の周波数です。また、カットオフが速く変わっても安定しています。たとえば、プレイヤーが壁の横を走り抜けるときです。以下のコードはこれを使います。

コストは小さいです。再生中の音はボイスと呼ばれ、ステレオのボイス 64 本は、毎秒約 600 万サンプルです。サンプルごとに 5 回の加算と乗算があるとすると、毎秒約 3,000 万回の演算です。一つの CPU コアは、毎秒数十億回ができます。

### カットオフをオクターブ単位で動かす

`occ` を、どれだけ音が遮られているかを表すものとします。0 が開けた空気、1 が分厚いコンクリートです。素直な考えは、カットオフを 20,000 Hz から 400 Hz へ等間隔で動かすことです。`f_c = 20000 * (1 - occ) + 400 * occ` です。しかし `occ = 0.5` では、これは 10,200 Hz になります。20,000 Hz からわずか約一オクターブ下で、違いはほとんど聞こえません。オクターブの半分近くは、0.90 から 1.00 の最後の一割の中で通り過ぎてしまいます。

人は音の高さをオクターブで聞くので、カットオフもオクターブで動かすべきです。

```text
f_c(occ) = f_max * pow(f_min / f_max, occ)
```

| 遮蔽 `occ` | Hz で等間隔 | オクターブで等間隔 | 聞こえ方 |
| --- | --- | --- | --- |
| `0.00` | `20,000 Hz` | `20,000 Hz` | 直接音、変化なし |
| `0.25` | `15,100 Hz`（聞こえる変化なし） | `7,521 Hz` | 最も高い周波数が少し弱くなる |
| `0.50` | `10,200 Hz`（ほとんどこもらない） | `2,828 Hz` | 木のドアやガラス板の後ろ |
| `0.75` | `5,300 Hz` | `1,064 Hz` | 分厚い内壁の後ろ、または角の向こう |
| `1.00` | `400 Hz` | `400 Hz` | 分厚いコンクリートの後ろ、低音だけが残る |

```cpp
#include <algorithm>
#include <cmath>

struct OcclusionLPF {
    float state = 0.0f;         // TPT の積分器の記憶
    float currentCoeff = 0.99f; // サンプルごとに平滑化し、ジッパーノイズを消す

    static float cutoffFromOcclusion(float occ, float fMin = 400.0f, float fMax = 20000.0f) {
        occ = std::clamp(occ, 0.0f, 1.0f);
        return fMax * std::pow(fMin / fMax, occ);
    }

    // リアルタイムのオーディオスレッドで実行する（確保なし、ロックなし）。
    void processBlock(float* samples, int numSamples, float targetOcc, float sampleRate) {
        constexpr float kPi = 3.14159265358979f;
        float fc = cutoffFromOcclusion(targetOcc);
        float g = std::tan(kPi * std::min(fc, 0.45f * sampleRate) / sampleRate);
        float targetCoeff = g / (1.0f + g);

        // オーディオブロック全体（例: 512 サンプル = 10.67 ms）で線形に変化させ、クリックを防ぐ。
        float step = (targetCoeff - currentCoeff) / static_cast<float>(numSamples);

        for (int i = 0; i < numSamples; ++i) {
            currentCoeff += step;
            float v = (samples[i] - state) * currentCoeff;
            float y = v + state;
            state = y + v;
            samples[i] = y;
        }
    }
};
```
```plain
何かが邪魔をすると、音をこもらせます。壁は、低い音よりも高い音を強く押しとどめます。

1. 遮られている度合いから、音がどの高さまで通るかを求める。経路が開いていれば 20,000 Hz、遮られていれば 400 Hz。
2. 音をサンプルごとにたどり、この高さより上のすべてを弱める。
3. 新しい設定へは、サンプルのブロック全体をかけて少しずつ移る。急に変えるとクリックするから。
```

---

## 壁を通り、壁を回る

音源から聞き手までの一本の光線は、二つの状況で誤った答えを出します。

1. 厚さ 15 cm の街灯の柱が、光線を 2 フレームの間横切ります。遮蔽は 0 から 1 へ跳ね上がり、また 0 に戻り、音は一瞬こもります。
2. 番兵が角の向こうに立ち、開いた戸口から 3 メートルのところにいます。光線はコンクリート壁に当たるので、ゲームは音を完全に遮られたものとして扱います。現実には、音は戸口を通って届き、それはあなたが音を聞く方向でもあります。

そのため、Wwise Spatial Audio のようなオーディオエンジンは二つの経路を組み合わせます。

- 壁を通る経路: 音源の周りのわずかに異なる点へ 1〜5 本の光線を送ります。これはワーカースレッドで行い、オーディオスレッドでは行いません。途中のすべての素材が、音量を少しずつ奪います。これらの値は耳で調整します。出発点は、ガラスで 4 dB、薄い内壁（ドライウォール）で 12 dB、コンクリートで 32 dB です。結果は 100〜200 ms かけて変化させ、決して跳ねないようにします。
- 壁を回る経路: すべてのドアと窓は==ポータル==、つまり音が一つの部屋から次の部屋へ通れる点です。音源から、開いたポータルを通って聞き手までの最短経路を、たとえばダイクストラ法で探します。その長さ `d_path` を、直線の距離 `d_direct` と比べます。

```text
    [番兵] ──── 3 m ────► (戸口のポータル P)
                                   │
                                  4 m
                                   ▼
                               [プレイヤー]

  d_direct = 5.0 m（コンクリートの壁に遮られる）
  d_path   = 3.0 + 4.0 = 7.0 m（ポータルの縁を回る角度 = 90 度）

  回折による遮蔽 = clamp((d_path / d_direct - 1.0) * kStretch + bendAngle / pi, 0, 1)
  見かけの音源位置 = ポータル P（減衰が正確なままになるよう、距離 d_path に置く）
```

回り道が長く、角が鋭いほど、音はこもります。`kStretch` は調整する数で、以下のコードでは 0.75 を使います。音は最後のポータルの方向から、`d_path` だけ離れているかのように鳴ります。この例では 7 m です。

```cpp
#include <algorithm>
#include <cmath>
#include <limits>
#include <vector>

struct Vec3 { float x, y, z; };
inline float dist3(Vec3 a, Vec3 b) {
    float dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z;
    return std::sqrt(dx * dx + dy * dy + dz * dz);
}

struct PortalNode {
    Vec3  pos;
    float openness; // 0.0 = 閉じたドア、1.0 = 全開
    std::vector<int> neighbors; // 共有する部屋でつながるポータル
};

struct DiffractionResult {
    float pathLength;
    float occlusion;      // [0, 1]
    Vec3  apparentSource; // 聞き手の直前のポータル（ステレオ / HRTF のパンニングの向きに使う）
};

// 小さな屋内のポータルグラフ（50〜300 ノード）で、開いたポータルを通る最短の回折経路を求める。
DiffractionResult computePortalDiffraction(const std::vector<PortalNode>& portals,
                                           Vec3 emitter, int emitterPortalStart,
                                           Vec3 listener, int listenerPortalEnd) {
    const int n = static_cast<int>(portals.size());
    constexpr float INF = std::numeric_limits<float>::infinity();
    std::vector<float> dist(n, INF);
    std::vector<int>   parent(n, -1);
    std::vector<bool>  visited(n, false);

    // 音源の部屋から見えるポータルで初期化する（ここでは単純化して一つだけ）。
    if (portals[emitterPortalStart].openness >= 0.05f)   // 閉じた最初のドアは何も通さない
        dist[emitterPortalStart] = dist3(emitter, portals[emitterPortalStart].pos);

    for (int iter = 0; iter < n; ++iter) {
        int u = -1;
        float best = INF;
        for (int i = 0; i < n; ++i) {
            if (!visited[i] && dist[i] < best) { best = dist[i]; u = i; }
        }
        if (u == -1 || u == listenerPortalEnd) break;
        visited[u] = true;

        for (int v : portals[u].neighbors) {
            if (portals[v].openness < 0.05f) continue; // 閉じたドアは回折を妨げる
            float closedPenalty = (1.0f - portals[v].openness) * 6.0f;
            float alt = dist[u] + dist3(portals[u].pos, portals[v].pos) + closedPenalty;
            if (alt < dist[v]) {
                dist[v] = alt;
                parent[v] = u;
            }
        }
    }

    float dDirect = std::max(dist3(emitter, listener), 0.1f);
    if (!std::isfinite(dist[listenerPortalEnd])) {
        return { INF, 1.0f, emitter }; // 完全に閉じている: 壁を通る透過だけに頼る
    }

    float dPath = dist[listenerPortalEnd] + dist3(portals[listenerPortalEnd].pos, listener);
    float ratio = std::max(0.0f, (dPath / dDirect) - 1.0f);
    float occ = std::min(1.0f, ratio * 0.75f);           // kStretch = 0.75。bendAngle / pi が分かれば加える
    return { dPath, occ, portals[listenerPortalEnd].pos };
}
```
```plain
音がドアを通って耳まで届く道筋を見つけます。

1. 部屋はドアの地図で、各ドアは、どのドアへつながるかを知っている。
2. 音に最も近いドアから始める。そこから、これまでで最も近道のドアへ進む。閉じたドアは何も通さず、半開きのドアは遠回りとして数える。
3. この道筋を、壁を通る直線と比べる。回り道が長いほど、音はこもる。
4. 音は、あなたの前にある最後のドアから聞こえるようにする。そこが、実際に聞こえる方向だから。
5. 道筋がまったくなければ、壁を通る音だけが残る。
```

各経路で、どれだけの音が失われるかを比べ、失うほうが少ない経路を使います。それがいちばんよく聞こえる経路だからです。薄い内壁の後ろでは、壁を通る経路のほうが有利なこともあります。コンクリートの後ろでは、ほぼ常に開いたドアの経路です。

---

## 直接音と共有の残響

すべてのボイスに独自の残響を与えないでください。64 個のボイスがそれぞれ 2 秒の残響をもつと、CPU は同じ部屋を 64 回計算することになります。代わりに、ミキサーはすべてのボイスを二つの部分に分けます。ドライ部分は直接音です。ウェット部分は、多くのボイスが共有する残響へ入ります。

```text
ボイス i（デコード済みの PCM）
  ├──► [直接の遮蔽 LPF + ゲイン] ──► [HRTF / ステレオパンナー] ──► ドライバス ──┐
  │                                                                           ├──► マスター出力
  └──► [遮蔽のセンドゲイン] ──► 共有の部屋の Aux バス（2〜4 個の FDN 残響のうち 1 つ）┘
```

この図で PCM は素のサンプルのことで、LPF はローパスフィルターのことです。HRTF はヘッドホンで音に方向を与えるフィルターです。バスは、そこへ入る音を足し合わせるもので、FDN は一般的な種類の残響です。

柱と閉じたドアは、この二つの部分を違う方法で変えます。

- 障害（obstruction）: 音と聞き手は同じ部屋にあり、その間にコンクリートの柱があります。ドライ部分は小さくなり、高い周波数を失います。たとえば `occ = 0.7` です。ウェット部分は 100% 近くに留まります。音は今も、天井と壁を伝ってあなたに届くからです。
- 遮蔽（occlusion）: 音は別の部屋にあり、閉じたドアの向こうにあります。両方の部分がこもります。別の部屋の残響はドアを通って届くので、自分の部屋の残響のように周りを取り囲むことはありません。

---

## 同時にミックスする音の数

大きな戦闘では、250〜400 個の音が同時にアクティブになりえます。弾丸の着弾、薬莢、炎、鳥、遠くの爆発、話し声などです。

オーディオスレッドは、それらをブロック単位でミックスします。48 kHz では、512 サンプルのブロックは 10.67 ms、256 サンプルのブロックは 5.33 ms続きます。次のブロックは、現在のブロックが終わる前に準備できていなければなりません。300 個の圧縮された音をデコードして、それぞれを空間に配置するのには、それより長くかかることがあります。そうなるとプレイヤーはクリックやパチパチという音を聞きます。

そのため、ゲームは固定数のボイス（通常 32〜64）をミックスします。これらを物理ボイスと呼びます。ほかのすべての音は==仮想ボイス==になります。ゲームは仮想ボイスを追跡しますが、ミックスはしません。

- すべての音は、どれだけよく聞こえるかの点数を、毎秒 50〜100 回もらいます。
  `scoreDb = baseVolumeDb + priorityBiasDb - distanceAttenuationDb - occlusionLossDb`
- 最も高い点数をもつ 64 個の音が物理ボイスです。それらはデコードされ、フィルターされ、ミックスされます。
- ほかは仮想です。それぞれが約 40 バイトを必要とし、デコードもフィルターもしません。ブロックごとに、ゲームはその再生位置を進めるだけです。`playheadSample += blockSamples`。プレイヤーが仮想になったジェネレーターに戻ってくると、その音は、今ならそこにあったはずのループの位置から続きます。
- すでに物理的なボイスには 3 dB のボーナスが付きます。これがないと、同じくらい大きい二つの音が、毎秒 100 回入れ替わってしまうかもしれません。

```cpp
#include <algorithm>
#include <cstdint>
#include <vector>

struct SoundVoice {
    uint32_t id;
    float    scoreDb;        // baseGain + priorityBias - distAtten - occLoss
    uint64_t playheadSample;
    uint64_t totalSamples;
    bool     looping;
    bool     isPhysical;     // true = 本物の DSP / デコードのスロット、false = 仮想の時間追跡
    float    fadeGain;       // 現在のゲイン。ミキサーは 10 ms かけて fadeTarget へ動かす
    float    fadeTarget;     // 1 = フェードイン、0 = フェードアウト。その後ミキサーがスロットを解放する
};

void updateVoiceVirtualization(std::vector<SoundVoice>& voices, size_t maxPhysicalVoices,
                               uint32_t blockSamples) {
    constexpr float kHysteresisDb = 3.0f; // 現在物理的なボイスを優遇し、入れ替わりを防ぐ

    // 1. 実効スコアの降順に並べる（物理ボイスには +3 dB の粘り）。
    std::vector<size_t> order(voices.size());
    for (size_t i = 0; i < voices.size(); ++i) order[i] = i;

    std::sort(order.begin(), order.end(), [&](size_t a, size_t b) {
        float sa = voices[a].scoreDb + (voices[a].isPhysical ? kHysteresisDb : 0.0f);
        float sb = voices[b].scoreDb + (voices[b].isPhysical ? kHysteresisDb : 0.0f);
        return sa > sb;
    });

    // 2. 上位 N 個を物理に昇格させ、残りをゼロ DSP の仮想追跡に降格させる。
    for (size_t rank = 0; rank < order.size(); ++rank) {
        SoundVoice& v = voices[order[rank]];
        bool shouldBePhysical = (rank < maxPhysicalVoices) && (v.scoreDb > -72.0f);

        if (shouldBePhysical && !v.isPhysical) {
            v.isPhysical = true;
            v.fadeGain = 0.0f;
            v.fadeTarget = 1.0f; // 次の 10 ms でフェードイン
        } else if (!shouldBePhysical && v.isPhysical) {
            v.isPhysical = false;
            v.fadeTarget = 0.0f; // 先にフェードアウトし、その後デコーダーと DSP のスロットを解放
        }

        // 仮想ボイスはブロックごとに整数の加算 1 回だけのコストで、無音の間も正確な位置を保つ。
        if (!v.isPhysical) {
            v.playheadSample += blockSamples;
            if (v.looping && v.totalSamples > 0) {
                v.playheadSample %= v.totalSamples;
            }
        }
    }
}
```
```plain
多すぎるとき、最も重要な音だけを鳴らします。ほかの音は場所を失いません。

1. 音を、どれだけ大きく重要かで並べる。すでに鳴っているものには 3 デシベルの上乗せがあり、似た二つの音が絶えず入れ替わらないようにする。
2. 上限が許す数だけ、リストの先頭から鳴らす。聞こえないほど小さい音は外す。
3. 外れる音はフェードアウトし、新しい音はフェードインするので、何もクリックしない。
4. 鳴らされない音は、今そこにあったはずの位置だけを数える。戻ってきたときは、正しい場所から続く。
```

---

## よくある間違い

- オーディオスレッドで光線を撃つ。そのスレッドは物理システムが空くまで待つことになり、10.67 ms を逃して、音がパチパチします。光線を送り、ポータルを探すのは、ワーカースレッドで毎秒 10〜30 回行ってください。結果は、アトミック変数などを使い、ロックなしでオーディオスレッドへ渡してください。
- カットオフがブロックの間にしか変わらない。18 kHz から 500 Hz への跳躍は、ポップ音になります。小さな跳躍が続くとジッパーのように聞こえるので、これをジッパーノイズと呼びます。フィルターのコードの `processBlock` のように、サンプルごとに少しずつ値を変えてください。
- 途中で止まるボイス。別の音がその場所を取ると、信号は一サンプルから次のサンプルへかけてゼロに落ち、クリックが聞こえます。古いボイスは先に、5〜10 ms（256〜512 サンプル）かけてフェードアウトさせてください。
- 短い音を仮想ボイスにする。遠くの 0.3 秒の足音は、誰かがそれを聞き直す前に終わっています。場所を失ったら、そのような音は止め、仮想ボイスはループ、話し声、音楽のために残してください。
