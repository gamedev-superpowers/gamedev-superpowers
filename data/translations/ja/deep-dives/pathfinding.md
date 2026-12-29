## 教科書的な A* の代償

512×512 のセル（全部で 262,144 個）を部屋に分けたマップを取り、ランダムな二つのセルの間の経路を探します。ダイクストラ法はあらゆる方向に広がり、ゴールに着くまでに約 120,000 セルを開きます。私たちのテストでは、1 ユニットあたり約 50 ms かかりました。

A* はゴールの方へ寄り、同じ経路に対して約 12,000 セルを開きました。`std::priority_queue` と `std::unordered_map<Cell, Node>` を使った、C++ の教科書的な版でも、1 回の探索に約 5 ms かかりました。その時間のおよそ三分の二は、探索そのものではありませんでした。セルごとにメモリを確保し、ハッシュマップでセルを探し、待ち行列から重複した項目を取り除くことに使われていました。下の平らな配列を使った同じ探索は、約 1.7 ms でした。300 ユニットが一度に命令を受けると、教科書的な版ではゲームが 1.5 秒ほど固まります。

> [!NOTE] このページのタイミングの出どころ
> 下のコードを（MSVC、`/O2`）でコンパイルし、Ryzen 7 5700X の一つのスレッドで実行しました。探索は、互いに到達できるランダムなセルの間で行い、マップは、本文が別のものを指定しない限り、扉でつながれた 32 セルの部屋で構成しました。ミリ秒より比率を信頼してください。そして、自分のマップで計測してください。

コストを下げる方法は四つあります。

1. グリッドに合う推定値を使う。
2. メモリを確保しない探索にする。
3. より少ない場所だけを調べる探索にする。
4. 多くのユニットが同じゴールを目指すなら、一つの共有の方向の場を使う。

---

## 決して高すぎない推定

A* は常に、`f(n) = g(n) + h(n)` が最も小さいセルを開きます。ここで `g(n)` は、始点から `n` までの経路の正確なコストです。ヒューリスティック `h(n)` は、そこからゴールまでの残りのコストを推定します。

推定の二つの性質が、経路が最短になるかどうか、そしてそれを見つけるのにどれだけの仕事がかかるかを決めます。

1. 推定が実際の残りのコスト `h*(n)` を超えないとき、それは ==許容的（admissible）== です。書き方は `h(n) <= h*(n)` です。このとき A* は最短経路を返します。
2. 一つのステップで、推定値がそのステップのコスト以上に下がらないとき、それは一貫的（consistent）です。書き方は `h(n) <= cost(n, n') + h(n')` です。開かれるのを待つセル（open 集合）から最初に取り出されたセルは、そのときの `g(n)` がすでに最良です。同じセルを二度開く必要はありません。

八方向のグリッドでは、直線のステップのコストは `D = 1`、斜めのステップは `D2 = sqrt(2)` です。整数で扱いたいなら、それぞれ `10` と `14` です。マンハッタン距離（`dx + dy`）は斜めに対して高すぎるので、許容的ではありません。直線距離（`sqrt(dx^2 + dy^2)`）は必要以上に低いので、余分なセルを開いてしまいます。平らな地面で正確になる推定は、オクタイル距離です。

```text
dx = |x - goalX|
dy = |y - goalY|
h_octile = D * (dx + dy) + (D2 - 2 * D) * min(dx, dy)
```

> [!TIP] わずかな押しで平らな地面の同点を割る
> 開けたグリッドでは、何千もの経路が正確に同じ `f = g + h` を持ちます。`f = g + h * (1.0 + 1e-4)` のように推定をわずかに大きくすると、ゴールに近いセルが同点で勝ちます。何もない 512×512 のグリッドでは、これにより開かれたセルが約 11,700 から 240 に減りました。セルの 2% が塞がれているとき、約 9,000 から 850 に減りました。部屋の多いマップでは、壁がもともと同点を崩すので、約 3% しか節約できませんでした。その代償として、経路は最良のものより最大 0.01% 長くなることがあります。800 のテスト経路のどれもそうはなりませんでした。

---

## メモリを確保しない探索

三つの変更で、512×512 のマップでの探索が約 5 ms から約 1.7 ms になりました。256×256 のマップでは、同じコードが約 0.4 ms です。探索のループ自体は、何もメモリを確保しません。

1. 最初の探索の前に、`width * height` 個の平らな `Node` 配列を一つ確保します。セルは 24 バイトを使うので、512×512 のセルは約 6 MB が必要です。
2. 二回の探索の間で配列を消去しません。`uint32_t` のカウンタ `gen` を保持し、探索のたびに 1 増やします。`node.gen` がカウンタと違うセルは、まだ訪れていません。一回の加算で 262,144 セルすべてがリセットされます。`memset` なら 6 MB を消去しなければならないところです。
3. 開いているセルは、二分の最小ヒープに保持します。これは、先頭に常に最小の値がある配列です。各セルのヒープ内の位置は `heapPos` として保存します。探索がすでに開いているセルへのより短い道を見つけたら、そのセルをその場で上へ動かします。これは decrease-key と呼ばれます。`std::priority_queue` はこれができないので、教科書的な版ではセルを二回追加してしまいます。

```cpp
#include <cmath>
#include <cstdint>
#include <vector>
#include <algorithm>

class GridAStar {
public:
    GridAStar(int width, int height)
        : w(width), h(height), nodes(width * height), heap(width * height) {}

    // 始点からゴールまでのセルのインデックスを返す。探索のループはメモリを確保しない。
    bool findPath(const uint8_t* blocked, int startIdx, int goalIdx, std::vector<int>& outPath) {
        outPath.clear();
        if (blocked[startIdx] || blocked[goalIdx]) return false;
        if (startIdx == goalIdx) { outPath.push_back(startIdx); return true; }

        // O(1) のリセット: uint32 がひっくり返る（約 40 億回の探索）ときだけ memset する。
        if (++gen == 0) {
            for (auto& n : nodes) n.gen = 0;
            gen = 1;
        }
        heapSize = 0;

        int gx = goalIdx % w, gy = goalIdx / w;
        auto octile = [&](int idx) -> float {
            float dx = static_cast<float>(std::abs((idx % w) - gx));
            float dy = static_cast<float>(std::abs((idx / w) - gy));
            constexpr float D2_MINUS_2D = 1.41421356f - 2.0f;
            return (dx + dy + D2_MINUS_2D * std::min(dx, dy)) * 1.0001f;
        };

        auto& start = nodes[startIdx];
        start.gen = gen;
        start.g = 0.0f;
        start.f = octile(startIdx);
        start.parent = -1;
        start.closed = 0;
        start.heapPos = -1;
        heapPush(startIdx);

        static constexpr int DX[8] = { 1, -1,  0,  0,  1,  1, -1, -1 };
        static constexpr int DY[8] = { 0,  0,  1, -1,  1, -1,  1, -1 };
        static constexpr float COST[8] = {
            1.0f, 1.0f, 1.0f, 1.0f,
            1.41421356f, 1.41421356f, 1.41421356f, 1.41421356f
        };

        while (heapSize > 0) {
            int cur = heapPop();
            if (cur == goalIdx) {
                for (int c = goalIdx; c != -1; c = nodes[c].parent) outPath.push_back(c);
                std::reverse(outPath.begin(), outPath.end());
                return true;
            }
            nodes[cur].closed = 1;
            int cx = cur % w, cy = cur / w;

            for (int d = 0; d < 8; ++d) {
                int nx = cx + DX[d], ny = cy + DY[d];
                if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
                int next = ny * w + nx;
                if (blocked[next]) continue;

                // 接している二つの壁のタイルの間で、斜めに角を切ることを防ぐ。
                if (d >= 4 && (blocked[cy * w + nx] || blocked[ny * w + cx])) continue;

                auto& nn = nodes[next];
                float newG = nodes[cur].g + COST[d];

                if (nn.gen != gen) {
                    nn.gen = gen;
                    nn.g = newG;
                    nn.f = newG + octile(next);
                    nn.parent = cur;
                    nn.closed = 0;
                    nn.heapPos = -1;
                    heapPush(next);
                } else if (!nn.closed && newG < nn.g) {
                    nn.g = newG;
                    nn.f = newG + octile(next);
                    nn.parent = cur;
                    siftUp(nn.heapPos);
                }
            }
        }
        return false;
    }

private:
    struct Node {
        float    g = 0.0f;
        float    f = 0.0f;
        int32_t  parent = -1;
        int32_t  heapPos = -1;
        uint32_t gen = 0;
        uint8_t  closed = 0;
    };

    int w, h;
    uint32_t gen = 0;
    int heapSize = 0;
    std::vector<Node> nodes;
    std::vector<int>  heap;

    void heapPush(int cell) {
        int pos = heapSize++;
        heap[pos] = cell;
        nodes[cell].heapPos = pos;
        siftUp(pos);
    }

    int heapPop() {
        int top = heap[0];
        nodes[top].heapPos = -1;
        int last = heap[--heapSize];
        if (heapSize > 0) {
            heap[0] = last;
            nodes[last].heapPos = 0;
            siftDown(0);
        }
        return top;
    }

    void siftUp(int pos) {
        int cell = heap[pos];
        float f = nodes[cell].f;
        while (pos > 0) {
            int parentPos = (pos - 1) >> 1;
            int parentCell = heap[parentPos];
            if (nodes[parentCell].f <= f) break;
            heap[pos] = parentCell;
            nodes[parentCell].heapPos = pos;
            pos = parentPos;
        }
        heap[pos] = cell;
        nodes[cell].heapPos = pos;
    }

    void siftDown(int pos) {
        int cell = heap[pos];
        float f = nodes[cell].f;
        while (true) {
            int left = (pos << 1) + 1;
            if (left >= heapSize) break;
            int smallest = left;
            int right = left + 1;
            if (right < heapSize && nodes[heap[right]].f < nodes[heap[left]].f) {
                smallest = right;
            }
            if (f <= nodes[heap[smallest]].f) break;
            heap[pos] = heap[smallest];
            nodes[heap[pos]].heapPos = pos;
            pos = smallest;
        }
        heap[pos] = cell;
        nodes[cell].heapPos = pos;
    }
};
```
```plain
八方向のグリッドで、壁を避けて最短の道を見つけます。

1. 調べるマスのリストを持ちます。最初に来るのは、これまでの道と残りの道の推定、この二つの数の和が最も小さいマスです。そのため、探索はゴールへ向かいます。
2. 最初のマスを取り、その八つの隣を調べます。壁はとばし、壁の角を決して横切りません。
3. 隣のマスへの道として、これまでで最も短いものなら、その長さと、どこから来たかを書き留めます。
4. ゴールが出てきたら、書き留めた印をたどって始点まで戻ります。それが経路です。
5. すべてのメモリは前もって確保します。各探索には番号があり、古い番号の印は空として扱うので、何も消去する必要はありません。
```

---

## グリッドでのジャンプポイント探索

どの一歩も同じコストの開けたグリッドでは、東に五歩、そのあと北東に五歩は、その二つを混ぜたどの道とも正確に同じ長さです。通常の A* は、そうした経路に時間の大半を使います。それらは歩む順番だけが違うからです。

==ジャンプポイント探索（JPS; Harabor と Grastien、2011）== は、間のセルを決して待ち行列に入れません。現在のセルから、方向 `(dx, dy)` にまっすぐ進み、次の三つのどれかが起きるまで続けます。

1. 壁かマップの端にぶつかり、何も返さない。
2. ゴールに着き、ゴールを返す。
3. 障害物の角のセルに着く。そこでは、隣のセルへの最短経路がこのセルを通らなければならない。その隣は ==強制的（forced）== と呼ばれます。角のセルはジャンプポイントであり、それだけが待ち行列に入ります。

斜めの `(dx, dy)` に沿って調べるとき、各ステップは直線の二方向 `(dx, 0)` と `(0, dy)` にも沿って調べます。そのどちらかがゴールか強制的な隣を見つけたら、斜めの線上のセルもジャンプポイントになります。

どの一歩も同じコストの開けたマップでは、JPS は待ち行列に入れるセルがごく一部で済み、それでも最短経路を返します。Harabor と Grastien のテストでは、Baldur's Gate と Dragon Age のマップで、通常の A* より 25〜30 倍速く終わりました。

> [!WARNING] どの一歩も同じコストでなければならない
> JPS はセルを見ずに飛ばすので、コストの違う地面では誤ります。たとえば、道路が `0.5`、沼地が `3.0` の場合です。そうした場所では、平らな配列の A*、まず大きな地域単位で計画する探索（`HPA*`）、またはナビゲーションメッシュを使ってください。2011 年の論文のルールは、壁の角を越える斜めのステップも許しています。上のコードのようにそれを禁じるなら、その禁止に合わせた強制的な隣のルールの版が必要です。

---

## ナビゲーションメッシュ上のまっすぐな経路

複数の階、橋、曲がった壁がある 3D のレベルでは、グリッドは多くのメモリを使い、ユニットは 45° 刻みで歩くことになります。そのため、多くの 3D エンジンは、地面をナビゲーションメッシュに変換します。それは、ユニットが歩けるすべての場所を覆う、凸ポリゴン（へこみのない形）の集まりです。Recast と Detour は、これを作るための二つのライブラリです。

これらのポリゴンでは、A* の仕事はわずかです。グリッドの何千ものセルを使う開けた床が、数個のポリゴンになるからです。結果は回廊です。ポリゴンの列と、その間にあるユニットが横切らなければならない辺 `(left_i, right_i)` です。そうした辺はポータルと呼ばれます。ポリゴンの中心を通る線は、ジグザグになってしまいます。

回廊の中を通る糸のように、経路をまっすぐに引き締めるには、Mikko Mononen が Simple Stupid Funnel Algorithm として発表した漏斗のアルゴリズムを使います。それは、頂点（apex）と呼ばれる一点に立ちます。最初は経路の始点です。そこから、新しいポータルごとに狭まることができる左右の境界を持ちます。一方の境界がもう一方を越えたら、経路はその角で曲がらなければならず、その角が新しい頂点になります。

```text
                portalLeft[i]
               /
    apex ─────/─────── （新しい左右が内側に収まる限り漏斗は狭まる）
              \
               \
                portalRight[i]

  newRight が portalLeft を越えたら:
    -> portalLeft を経路の角として出力する
    -> apex = portalLeft とし、leftIndex から漏斗を再開する
```

結果は、その回廊の中の最短経路です。下のコードを、2 万個のランダムな回廊でのブルートフォース探索と比べて確かめたところ、すべての長さが一致しました。通常は、ポータルを一回たどり、追加した角のたびに再開します。二つのポータルが角を共有するときは、経路がその角を二回持つことがあるので、直前の点と同じ点はとばしてください。

コードを使う前に、軸の向きを確かめてください。`triArea2(a, b, c) <= 0` は、X が右、Y が上を向いているとき、`c` が `a` から `b` への線の右側にあるか、線上にあることを意味します。画面のように Y が下を向いているなら、ポータルを埋めるときに `left` と `right` を入れ替えてください。

```cpp
#include <vector>
#include <cmath>

struct Vec2 { float x, y; };
struct Portal { Vec2 left, right; };

inline float triArea2(Vec2 a, Vec2 b, Vec2 c) {
    return (b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y);
}

inline bool vequal(Vec2 a, Vec2 b) {
    float dx = a.x - b.x, dy = a.y - b.y;
    return (dx * dx + dy * dy) < 1e-10f;
}

// ポータルは、portals[0] に {start, start}、portals.back() に {goal, goal} を含むこと。
// 左右は、start から goal へ向かって前を見たときの順（+X が右、+Y が上）。
std::vector<Vec2> stringPull(const std::vector<Portal>& portals) {
    std::vector<Vec2> path;
    if (portals.empty()) return path;

    Vec2 apex        = portals[0].left;
    Vec2 portalLeft  = portals[0].left;
    Vec2 portalRight = portals[0].right;
    int  apexIdx = 0, leftIdx = 0, rightIdx = 0;

    path.push_back(apex);

    for (int i = 1; i < static_cast<int>(portals.size()); ++i) {
        Vec2 left  = portals[i].left;
        Vec2 right = portals[i].right;

        // 1. 漏斗の右側を狭めてみる（triArea2 >= 0 は、内側へ狭まることを意味する）。
        if (triArea2(apex, portalRight, right) >= 0.0f) {
            if (vequal(apex, portalRight) || triArea2(apex, portalLeft, right) < 0.0f) {
                portalRight = right;
                rightIdx = i;
            } else {
                // 右が左を越えたので、portalLeft が経路の角になる。
                path.push_back(portalLeft);
                apex = portalLeft;
                apexIdx = leftIdx;
                portalLeft = apex;
                portalRight = apex;
                leftIdx = apexIdx;
                rightIdx = apexIdx;
                i = apexIdx; // 角のポータルから走査を再開する
                continue;
            }
        }

        // 2. 漏斗の左側を狭めてみる（triArea2 <= 0 は、内側へ狭まることを意味する）。
        if (triArea2(apex, portalLeft, left) <= 0.0f) {
            if (vequal(apex, portalLeft) || triArea2(apex, portalRight, left) > 0.0f) {
                portalLeft = left;
                leftIdx = i;
            } else {
                // 左が右を越えたので、portalRight が経路の角になる。
                path.push_back(portalRight);
                apex = portalRight;
                apexIdx = rightIdx;
                portalLeft = apex;
                portalRight = apex;
                leftIdx = apexIdx;
                rightIdx = apexIdx;
                i = apexIdx;
                continue;
            }
        }
    }

    if (!vequal(path.back(), portals.back().left)) {
        path.push_back(portals.back().left);
    }
    return path;
}
```
```plain
経路を、扉の列を通る糸のようにぴんと引き締めます。

1. 探索は、始点からゴールまでの扉の列を返しました。どの扉にも、左の柱と右の柱があります。
2. 始点に立ち、次の扉を通して見ます。その柱の間の見通しが漏斗です。その後ろの各扉は、漏斗を狭めることはできますが、広げることはできません。
3. 扉が完全に漏斗の片側にあるなら、糸は柱の周りで曲がらなければなりません。その柱が経路の角になり、そこからまたすべてが始まります。
4. 最後に、ゴールを加えます。
```

---

## 多くのユニットのための一つの流れの場

500 体のゾンビがプレイヤーを追いかけるとき、あるいは 400 台の戦車が同じ門へ向かうとき、それぞれに別の A* を使うと、ほぼ同じ仕事を何百回もやることになります。

==流れの場（flow field）== は、探索を逆向きにします。

1. ゴールからグリッド全体へ、一つのダイクストラ探索を逆向きに行います。`dist[cell]` には、そのセルからゴールまでのコストを保存します。これは、ユニットが何体いても一度だけ行います。
2. 各セルに、`dist` が最も小さい隣を指す矢印 `flow[cell]` を保存します。より滑らかな操舵のためには、代わりに `dist` の傾きを使います。`(dist[x-1,y] - dist[x+1,y], dist[x,y-1] - dist[x,y+1])` です。
3. 各ユニットは `flow[agentCell]` を読みます。これは配列の一回の参照です。

### 何体のユニットで元が取れるか

256×256 のマップで、平らな配列の A* 一回の平均コストを `C_astar` とします。私たちの部屋では約 0.4 ms でした。マップ全体の流れの場一回のコストを `C_ff` とします。これは、65,536 セルに対する二分ヒープのダイクストラ法と、そのあとの矢印で、約 5 ms です。矢印を読むコストはほぼゼロです。

```text
A* の合計コスト(N)   = N * C_astar = N * 0.4 ms
流れの場の合計(N)    = C_ff        = 5 ms

損益分岐点 N* = C_ff / C_astar = 5 / 0.4 ≈ 13 体（一つのゴールを共有）
```

| 一つのゴールを目指すユニット（256×256 のグリッド） | ユニットごとの A* | 共有の一つの流れの場 | 速い方 |
| --- | --- | --- | --- |
| 5 | 2 ms | 5 ms | A*、2.5 倍速い |
| 13 | 5 ms | 5 ms | ほぼ同じ |
| 100 | 40 ms | 5 ms | 流れの場、8 倍速い |
| 500 | 200 ms | 5 ms | 流れの場、40 倍速い |

毎秒 60 フレームでは、1 フレームは 16.7 ms です。そのため、100 回の別々の探索は、二フレーム以上かかります。

損益分岐点はマップによって動きます。何もない 256×256 のグリッドでは、A* 一回の探索は 0.02 ms しかかからなかったので、流れの場の元を取るには約 250 体のユニットが必要です。どの一歩も同じコストなら、四方向の単純な幅優先探索で、流れの場を約 1 ms で作れるので、3 体で十分です。

256×256 のセルの流れの場は、セルごとに `int8_t dx, dy`、つまり 2 バイトを保存し、128 KB になります。直近の 16 個のゴールの流れの場は、2 MB に収まります。

---

## うまくいかない場合

- 角を切る斜めのステップ。`(cx + 1, cy + 1)` へのステップの前に、斜めに接する両側のセル `(cx + 1, cy)` と `(cx, cy + 1)` を必ず調べてください。どちらかが塞がっているのに許すと、ユニットは壁の角を通り抜け、接している二つの壁の間さえ通ります。
- ポータルで左右が入れ替わる。一つのポータルで左右を入れ替えると、`triArea2` の判定の符号が反転し、ユニットは壁の方へ戻るか、扉を通り損ないます。リストを作るときに、ユニットが出ていくポリゴンの中心から、すべてのポータルを調べてください: `triArea2(center, right, left) >= 0`。
- 誰も意図的に選んでいない推定への重み（`h * 2.0` など）。A* は開くセルが減りますが、経路は最良の二倍まで高くつくことがあり、ユニットはコの字型の壁の周りで奇妙な迂回をします。より長い経路が許されるところでだけ重みを使ってください。
- 毎フレーム作り直す流れの場。プレイヤーが 20 cm 動いても、ゴールは普通同じセルにあり、場は変わりません。ゴールが別のセルに入ったときか、毎秒 5〜10 回だけ作り直してください。ユニット同士がぶつからないように、近くでの操舵も加えてください。
