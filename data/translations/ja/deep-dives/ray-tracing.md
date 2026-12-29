## すべての三角形を判定できない理由

何も助けがなければ、10 万個の三角形のメッシュに対する一本のレイは、10 万回の判定になります。1920×1080 で、ピクセルごとにカメラのレイ一本、影のレイ一本、跳ね返りのレイ一本があると、フレームあたり約 620 万本のレイになります。つまり、フレームあたり約 6,200 億回の三角形の判定です。

==バウンディングボリューム階層（BVH）== は、三角形を箱にまとめ、その箱をさらに大きな箱にまとめます。箱の辺は x、y、z の軸に沿っているので、軸に平行なバウンディングボックス（AABB）と呼ばれます。レイが箱を外すと、その一回の安い判定で、中のすべての三角形が除外されます。箱同士が重なっているところでは、レイは複数の箱に入らなければなりません。最悪の場合、それでもすべての三角形を判定します。

---

## 二つの判定

### レイと箱

スラブは、平行な二つの平面の間の空間です。箱は、軸ごとに一つずつ、三つのスラブが重なる部分です。各スラブについて、レイがそこに入る位置と出る位置を求め、三つすべての内側にあるレイの部分を残します。何も残らなければ、レイは箱を外します。スラブと平行に走るレイは、専用の場合分けが必要です。ゼロ掛ける無限大は `NaN`（非数）になるからです。

```cpp
struct Vec3 { float x, y, z; };
struct AABB { Vec3 bmin, bmax; };

inline float hitAABB(Vec3 o, Vec3 d, const AABB& box, float tMax) {
    float lo = 0, hi = tMax;
    auto slab = [&](float p, float v, float a, float b) {
        if (v == 0) return p >= a && p <= b;
        float s = (a-p)/v, t = (b-p)/v;
        lo = std::max(lo, std::min(s,t));
        hi = std::min(hi, std::max(s,t));
        return lo <= hi;
    };
    if (!slab(o.x,d.x,box.bmin.x,box.bmax.x) ||
        !slab(o.y,d.y,box.bmin.y,box.bmax.y) ||
        !slab(o.z,d.z,box.bmin.z,box.bmax.z)) return INFINITY;
    return lo < tMax ? lo : INFINITY;
}
```
```plain
レイが箱に当たるかを確かめます。

1. 箱は、三組の平行な壁の間の空間です。各組について、レイがいつ入り、いつ出るかを求めます。
2. レイは、三組すべての間にいる間だけ箱の中にあります。そこで、最も遅い入り口と最も早い出口を取ります。出口が先に来たら、レイは箱を外しています。
3. 一組の壁に沿って走るレイは、それらを決して横切りません。その組については、レイが壁の間から始まるかどうかだけが問題です。
```

近いほうの子から先に訪れてください。そこで当たればレイが短くなり、より遠い箱の多くを飛ばせることがよくあります。

### レイと三角形（Möller–Trumbore）

この判定は、レイに沿った距離 `t` と、三角形の内側の位置 `(u, v)`（重心座標）を求めます。必要なのは三つの角だけで、事前に計算された平面は要りません。

```cpp
bool hitTriangle(Vec3 orig, Vec3 dir, Vec3 v0, Vec3 v1, Vec3 v2, float& tOut, float& uOut, float& vOut) {
    Vec3 e1 = v1 - v0;
    Vec3 e2 = v2 - v0;
    Vec3 p  = cross(dir, e2);
    float det = dot(e1, p);
    if (std::fabs(det) < 1e-7f) return false; // レイが三角形と平行

    float invDet = 1.0f / det;
    Vec3 s = orig - v0;
    float u = dot(s, p) * invDet;
    if (u < 0.0f || u > 1.0f) return false;

    Vec3 q = cross(s, e1);
    float v = dot(dir, q) * invDet;
    if (v < 0.0f || u + v > 1.0f) return false;

    float t = dot(e2, q) * invDet;
    if (t <= 1e-4f || t >= tOut) return false; // 原点より後ろ、または既存の最良の当たりより遠い
    
    tOut = t; uOut = u; vOut = v;
    return true;
}
```
```plain
レイが三角形に当たるか、そして当たる場所を確かめます。

1. 三角形に沿って走るレイは、それに当たることができません。
2. レイが最初の辺を通る位置を求めます。外側なら止めます。
3. 二つ目の辺についても同じことをします。二つを合わせて三つ目の辺を越えたら、やはり止めます。
4. そのあと距離を求めます。レイの始点より後ろ、または既に見つけたものより遠い当たりは数えません。
```

---

## 箱をどこで分けるか

単純なビルダーは、最も長い軸に沿って三角形を並べ、その半分を各箱に入れます。これは、実際のシーンではうまく働きません。そこでは、一枚の巨大な床の三角形が、2,000 枚の小さな草の三角形の隣にあるからです。両方の箱が巨大になり、重なってしまうことがあり、そうなるとレイは両方に入らなければなりません。

==表面積ヒューリスティック（SAH）== は、分割のコストを推定します。レイが親の箱 `P` に当たったとき、子の箱 `L` または `R` にも当たる確率は、その子の表面積を親の表面積で割ったものです。

```text
Cost(split) = C_trav + (Area(L) / Area(P)) * Count(L) * C_tri
                     + (Area(R) / Area(P)) * Count(R) * C_tri
```

`C_trav` は木を一段下りるコストで、`C_tri` は一つの三角形の判定のコストです。

すべての三角形で分割を試すと、三角形をソートする必要があるので `O(N log N)` の時間がかかります。多くのビルダーは代わりにビンを使います。各軸を 8〜16 個のビンに分け、各三角形の中心をそのどれかに入れます。16 個のビンなら、各軸には 15 か所の分割位置があり、合計 `3 × 15 = 45` の候補になります。ビンを左から一回、右から一回走査すると、すべての候補のコストが `O(N)` の時間で求まります。最も安い分割を取り、分割しない場合のコスト（葉のまま）と比べてください。

---

## スタックを使って木をたどる

GPU は再帰をうまく扱えないので、コードは自前の小さなスタックを持ちます。レジスタかローカルメモリに、32〜64 個のノード番号（`uint32_t`）です。レイが両方の子に当たると、遠いほうをスタックに積み、近いほうへ進みます。

```cpp
bool traceBVH(const BVH& bvh, Vec3 orig, Vec3 dir, float& tBest, int& hitTri) {
    // 空でない BVH、隣接する兄弟、そして tBest をレイの上限に設定して始める。
    hitTri = -1;
    // ビルダーは深さを 64 で打ち切るか、あふれ用の記憶域を用意しなければならない。
    uint32_t stack[64];
    int sp = 0;
    uint32_t nodeIdx = 0; // ルート

    while (true) {
        const BVHNode& node = bvh.nodes[nodeIdx];
        if (node.triCount > 0) { // 葉
            for (uint32_t i = 0; i < node.triCount; ++i) {
                int tri = bvh.triIndices[node.firstTri + i];
                float u, v;
                if (hitTriangle(orig, dir, triV0(tri), triV1(tri), triV2(tri), tBest, u, v)) {
                    hitTri = tri;
                }
            }
            if (sp == 0) break;
            nodeIdx = stack[--sp];
            continue;
        }

        uint32_t left = node.leftChild, right = left + 1;
        float distL = hitAABB(orig, dir, bvh.nodes[left].box,  tBest);
        float distR = hitAABB(orig, dir, bvh.nodes[right].box, tBest);

        // 左が常に近いほうの子になるように入れ替える
        if (distL > distR) { std::swap(distL, distR); std::swap(left, right); }

        if (distL == INFINITY) {
            if (sp == 0) break;
            nodeIdx = stack[--sp];
        } else {
            nodeIdx = left;
            if (distR < INFINITY) stack[sp++] = right; // 遠い子は後で使うためにスタックへ
        }
    }
    return hitTri >= 0;
}
```
```plain
すべての三角形を判定せずに、レイが最初に当たるものを見つけます。三角形は箱にまとめられ、箱はさらに大きな箱にまとめられます。

1. すべてを入れている箱から始めます。
2. 箱が二つの小さな箱を持つなら、両方を判定します。近いほうへ進み、もう一方は後のためにメモします。
3. 箱が三角形を持つなら、それを判定し、最も近い当たりを覚えます。
4. そのあと、メモから次の箱を取ります。最良の当たりより遠いものは飛ばします。
```

---

## 動くシーン

レイトレーシングのハードウェアは DXR、Vulkan Ray Tracing、Metal を通じてプログラムされ、どれも二段の木を使います。

- 下段（BLAS、bottom-level acceleration structure）は、メッシュごとに一つの BVH を、そのメッシュ自身の空間で保持します。読み込み時に一度だけ作るか、曲がるキャラクターのためにリフィットします。
- 上段（TLAS）は、シーンに置かれたすべてのメッシュを対象にした小さな BVH です。どれかが動いたら更新するか作り直します。その時間は別に計測してください。

==リフィット== は木を保ち、動いた中身に合うように各箱を、下から上へ `O(N)` の時間で作り直します。キャラクターのアニメーションのような小さな変化には、よく働きます。メッシュの部品が飛び散るときには、うまく働きません。箱が大きくなって重なり、木を作り直すまでレイが遅くなります。

## うまくいかない場合

- 自分自身に影を落とす表面。シャドウアクネと呼ばれます。当たった点 `P` からちょうど始まる影のレイや跳ね返りのレイは、`t ≈ 1e-6` で同じ三角形に再び当たることがよくあります。始点を幾何学的な法線に沿ってわずかに動かし（`P + N * eps`、大きなワールドでは距離に応じてスケール）、`t > 0` を確かめてください。
- 数で分けた箱。小さな小道具が大きな床や壁の三角形の隣にあると、同じ半分ずつの分割で重なる箱ができることがあります。SAH はそれを避けます。
- 長く探しすぎる影のレイ。影のレイには最も近い当たりは要りません。`0` と `distToLight` の間にある最初の物体で止めて構いません。
- キャッシュに収まらないノード。BVH のノードは、ちょうど 32 バイトに詰められます。`bmin` が 12 B、`leftOrFirst` が 4 B、`bmax` が 12 B、`triCount` が 4 B です。二つで 64 バイトのキャッシュラインを埋めるので、メモリの転送量が減ります。
