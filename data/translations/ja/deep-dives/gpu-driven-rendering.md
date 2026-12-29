## 描画呼び出しが CPU にかける負担

従来のレンダラーでは、CPU がシーンのオブジェクトを一つずつたどります。各オブジェクトのバウンディングボックスをカメラの視錐台と照合し、頂点バッファとマテリアルをバインドして、描画呼び出し（`vkCmdDrawIndexed` / `DrawIndexedInstanced`）を記録します。

時間は次のところに使われています：

- 描画呼び出しの一つ一つが、カリング、記録、送信のために CPU 時間を使います。その時間はシーン内のオブジェクト数とともに増えます。画面に映るものが少なくてもそうです。
- 60 fps では、一フレームは 16.7 ms です。カリングと記録に 1 オブジェクトあたり 1 µs かかるとします（例です。自分の環境で計測してください）。1 万個のオブジェクトなら 10 ms、5 万個なら 50 ms かかり、GPU はまだ何も描いていない段階でこの時間を使い切ります。
- その間、GPU は簡単に処理できたはずのコマンドを待って、遊んでしまうことがあります。
- ハードウェアのオクルージョンクエリ（`BeginQuery` / `GetQueryObject`）は CPU の負担を減らしません。その答えは GPU から戻ってこなければならないので、パイプラインを止めるか、数フレーム遅れて届きます。カメラが速く回ると、小道具が急に現れてしまいます。

==GPU 駆動のレンダリング== では、CPU はシーンのデータを一度だけアップロードし、間接描画コマンドを一つ発行します。GPU のコンピュートシェーダーが、どのオブジェクトが見えるかを判定し、そのレベル・オブ・ディテールを選び、描画コマンドを書き込みます。

---

## 共有バッファと二段階のカリング

一つの `vkCmdDrawIndexedIndirectCount`（DirectX 12 では `ExecuteIndirect`）で、何千もの異なるメッシュを描けます。そのためには三つのことが揃っている必要があります：

1. 共有のジオメトリバッファ。すべての静的メッシュの頂点を一つの大きなストレージバッファに入れ、そのインデックスを一つの大きなインデックスバッファに入れます。するとメッシュは、三つの数、12 バイトの `{indexCount, firstIndex, vertexOffset}` で表せます。
2. 番号で引くマテリアル。`gl_DrawID`（または `firstInstance` / `gl_BaseInstance`）が、頂点シェーダーとフラグメントシェーダーに、どの描画に属するかを教えます。それを使えば、シェーダーはオブジェクトの変換行列、マテリアル、テクスチャを、グローバルな配列の中から見つけられます。二つのメッシュの間で何もバインドしなくてよいので、これはバインドレスと呼ばれます。
3. 二段階のオクルージョンカリング。これには ==深度ピラミッド==（階層 Z バッファ、または Hi-Z）を使います。深度バッファと、どんどん小さくなるコピーの連なりです。少数の読み込みでオブジェクト全体を判定できます。フレームの開始時に存在する唯一のピラミッドは、前のフレームのものです。そのため、動いたものがある場所では古くなっています。そこでレンダラーは、まず描画し、新しいピラミッドを作り、拒否されたオブジェクトをもう一度判定します。こうすると、どのオブジェクトも一フレーム遅れて現れず、CPU は何も読み戻す必要がありません：

```text
  All N Instances (SSBO)
         │
         ▼
  [Phase 1 Compute Cull] ──► Frustum test + test against PREV-FRAME Hi-Z pyramid
         │                    ├─ Visible now      ──► DrawBuffer_Phase1
         │                    └─ Occluded by prev ──► FalseNegativeList (save for Phase 2)
         ▼
  [Phase 1 Indirect Draw] ──► Draw everything that survived Phase 1 into G-Buffer / Depth
         │
         ▼
  [Build Current Hi-Z]    ──► Downsample Depth buffer into conservative min/max mip chain
         │
         ▼
  [Phase 2 Compute Cull] ──► Re-test ONLY FalseNegativeList against CURRENT Hi-Z
         │                    (catches objects newly revealed by camera motion THIS frame!)
         ▼
  [Phase 2 Indirect Draw] ──► Draw newly disoccluded objects (zero 1-frame pop-in!)
         │
         ▼
  [Rebuild Final Hi-Z]    ──► Saved as next frame's Prev-Frame Hi-Z
```

> [!NOTE] リバース Z の深度ピラミッド
> リバース Z では、近クリップ面が `1.0`、遠クリップ面が `0.0` で、深度テストは `GL_GREATER` です。小さいコピーの各テクセルは、置き換える 2×2 のテクセルの `min()` を取ります。それは画面のそのタイルで最も遠い深度です。2 のべき乗のサイズのピラミッドを使ってください。奇数サイズのコピーは一行を取りこぼすからです。オブジェクトの投影されたバウンディングボックスの最も近い深度（`maxZ`）が、テクセル（`hizMinZ`）より小さければ、手前のジオメトリがそのオブジェクトを確実に隠しています。

---

## GLSL でのカリングシェーダー

この Vulkan GLSL 4.60 のコンピュートシェーダーは、インスタンスを並列にカリングします。各バウンディング球を画面へ投影し、球が 2×2 テクセル以下しか覆わないピラミッドのレベルを選び、生き残った各インスタンスについて `VkDrawIndexedIndirectCommand` を一つ追加します。

```glsl
#version 460
#extension GL_KHR_shader_subgroup_ballot : require

layout(local_size_x = 64, local_size_y = 1, local_size_z = 1) in;

struct InstanceData {
    vec4 sphereBounds;   // xyz = world center, w = world radius
    uint indexCount;
    uint firstIndex;
    int  vertexOffset;
    uint materialAndLod;
};

struct DrawIndexedIndirectCommand {
    uint indexCount;
    uint instanceCount;
    uint firstIndex;
    int  vertexOffset;
    uint firstInstance;
};

layout(std430, binding = 0) readonly  buffer Instances { InstanceData instances[]; };
layout(std430, binding = 1) writeonly buffer OutDraws  { DrawIndexedIndirectCommand draws[]; };
layout(std430, binding = 2) writeonly buffer OutIds    { uint visibleInstanceIds[]; };
layout(std430, binding = 3) buffer DrawCounter         { uint drawCount; };

layout(binding = 4) uniform sampler2D hizPyramid; // Reverse-Z min-depth mip chain. Point sampling, clamp to edge.

layout(push_constant) uniform CullParams {
    mat4 view;
    vec4 frustumPlanes[6]; // Normalized world-space planes, normals pointing inward
    float P00;             // proj[0][0]
    float P11;             // proj[1][1]
    float zNear;           // Positive near-plane distance (Reverse-Z: depth = zNear / -viewZ)
    uint  instanceCount;
    vec2  hizSize;         // Base mip width, height in pixels
} pc;

// Exact screen-space AABB of a view-space sphere (Mara & McGuire 2013).
// Returns false if sphere intersects the near plane (conservatively mark visible).
bool projectSphereToUV(vec3 c, float r, out vec4 aabbUV) {
    if (-c.z - r < pc.zNear) return false;

    vec2 cx = vec2(c.x, -c.z);
    vec2 vx = vec2(sqrt(max(dot(cx, cx) - r * r, 0.0)), r);
    vec2 minx = mat2(vx.x, vx.y, -vx.y, vx.x) * cx;
    vec2 maxx = mat2(vx.x, -vx.y, vx.y, vx.x) * cx;

    vec2 cy = vec2(c.y, -c.z);
    vec2 vy = vec2(sqrt(max(dot(cy, cy) - r * r, 0.0)), r);
    vec2 miny = mat2(vy.x, vy.y, -vy.y, vy.x) * cy;
    vec2 maxy = mat2(vy.x, -vy.y, vy.y, vy.x) * cy;

    // NDC [-1, 1] -> UV [0, 1]. P11 keeps its sign: negative in the usual Vulkan projection (y down).
    // With a y-up projection and a flipped viewport, use 0.5 - 0.5 * y instead.
    vec2 a = vec2(minx.x / minx.y * pc.P00, miny.x / miny.y * pc.P11);
    vec2 b = vec2(maxx.x / maxx.y * pc.P00, maxy.x / maxy.y * pc.P11);
    aabbUV = clamp(vec4(min(a, b), max(a, b)) * 0.5 + 0.5, 0.0, 1.0);
    return true;
}

void main() {
    uint idx = gl_GlobalInvocationID.x;
    bool visible = (idx < pc.instanceCount);
    InstanceData inst;

    if (visible) {
        inst = instances[idx];
        vec3 centerW = inst.sphereBounds.xyz;
        float radius = inst.sphereBounds.w;

        // 1. Six-plane world-space frustum cull.
        for (int i = 0; i < 6; ++i) {
            if (dot(pc.frustumPlanes[i].xyz, centerW) + pc.frustumPlanes[i].w < -radius) {
                visible = false;
                break;
            }
        }

        // 2. Conservative Reverse-Z Hi-Z occlusion test.
        if (visible) {
            vec3 centerV = (pc.view * vec4(centerW, 1.0)).xyz;
            vec4 uv;
            if (projectSphereToUV(centerV, radius, uv)) {
                vec2 sizePx = (uv.zw - uv.xy) * pc.hizSize;
                float mip = ceil(log2(max(max(sizePx.x, sizePx.y), 1.0)));

                // Sample the 4 corners at the mip where the box spans <= 2x2 texels.
                float d00 = textureLod(hizPyramid, uv.xy, mip).r;
                float d10 = textureLod(hizPyramid, vec2(uv.z, uv.y), mip).r;
                float d01 = textureLod(hizPyramid, vec2(uv.x, uv.w), mip).r;
                float d11 = textureLod(hizPyramid, uv.zw, mip).r;
                float hizFarthest = min(min(d00, d10), min(d01, d11));

                // Closest point on the sphere in Reverse-Z (larger Z = closer to camera).
                float sphereNearestZ = pc.zNear / (-centerV.z - radius);
                if (sphereNearestZ < hizFarthest) {
                    visible = false;
                }
            }
        }
    }

    // 3. Subgroup ballot compaction: 1 global atomic per wave of 32 or 64 threads.
    uvec4 ballot = subgroupBallot(visible);
    uint localCount = subgroupBallotBitCount(ballot);
    uint baseSlot = 0;
    if (subgroupElect() && localCount > 0) {
        baseSlot = atomicAdd(drawCount, localCount);
    }
    baseSlot = subgroupBroadcastFirst(baseSlot);

    if (visible) {
        uint slot = baseSlot + subgroupBallotExclusiveBitCount(ballot);
        visibleInstanceIds[slot] = idx;
        draws[slot] = DrawIndexedIndirectCommand(
            inst.indexCount,
            1u,
            inst.firstIndex,
            inst.vertexOffset,
            slot
        );
    }
}
```
```plain
グラフィックスカードに、何を描く必要があるかを決めさせます。シーンのオブジェクトごとに一度ずつ実行されます。

1. オブジェクトの周りに球を置きます。球が視界の外にあれば、そのオブジェクトを捨てます。
2. その球が画面上で覆う長方形を求めます。
3. その長方形の中で、すでに描かれている最も遠いものを調べます。だんだん小さくなる深度画像のコピーの組が、四回のサンプルでそれに答えます。球全体がその後ろにあれば、オブジェクトは隠れているので捨てます。
4. 残ったオブジェクトそれぞれについて、描画コマンドを書き込みます。32 個か 64 個のまとまりは、一回の要求でリストの場所をまとめて確保します。一つずつ要求すると、順番待ちになってしまうからです。
```

---

## 計測された時間

Ubisoft は、ストレス用のシーン（SIGGRAPH 2015）の時間を公表しました。Xbox One、1080p で、独立して動く 25 万個のオブジェクトと 1 GB のメッシュデータです。

| 段階 | 第一段階 | 第二段階 |
| --- | --- | --- |
| オブジェクトのカリングと LOD | 0.28 ms | 0.26 ms |
| クラスターのカリング | 0.09 ms | 0.04 ms |
| 描画（G バッファ） | 1.60 ms | 0.01 ms 未満 |
| 深度ピラミッド | 0.06 ms | |
| GPU の合計 | 2.3 ms | |
| CPU の合計 | 一つのコアで 0.2 ms | |

最後の行が効果を示しています。25 万個のオブジェクトが、CPU 時間わずか 0.2 ms です。同じ講演は、Assassin's Creed Unity 自体について、描画呼び出しが一桁から二桁少なくなったと報告していますが、GPU のジオメトリ処理は 10% 未満しか減っていません。

カリングそのものは、主にメモリの読み込みです。インスタンス一つあたり 32 バイトなので、10 万個のインスタンスは一パスあたり 3.2 MB です。そのため `InstanceData` は小さく保ってください。

シェーダーの最後の部分も時間を節約します。`subgroupBallot` がなければ、生き残ったすべてのスレッドが同じカウンターに対して `atomicAdd` を行い、順番待ちになります。使えば、32 個か 64 個のスレッドの各ウェーブが一回だけ行います。

さらに進めるなら、大きなメッシュを ==メッシュレット== に分けます。これは通常、頂点 64 個、三角形最大 126 個の小さなまとまりです。メッシュレットごとに同じ視錐台と Hi-Z のテストを行い、さらにカメラと反対を向いたものを拒否するコーンのテストを加えます。柱の裏に半分隠れた精細な彫像は、頂点シェーダーが動く前に、隠れた三角形の大部分を失います。Unreal の Nanite も同じ考えで、128 個の三角形からなるクラスターを扱います。

---

## よくある失敗と、使わないほうがよい場合

- 一つの段階だけにする。カメラが壁の角を越えたり、新しいショットに切り替わったりすると、前のフレームの深度は古くなっています。そうするとオブジェクトが一フレームのあいだ消えてしまいます。二段目を加えるか、テレポートやカメラのカット（`dot(prevForward, curForward) < 0.9`）の後は Hi-Z のテストを飛ばしてください。
- 球の中心をテストし、最も近い点（`-centerV.z - radius`）を使わない。大きなオブジェクトの中心は細い柱の裏にあり、その前面は手前に突き出しているかもしれません。そうするとオブジェクトは見えているのにカリングされてしまいます。
- マテリアルの種類が多すぎる。一つの `DrawIndexedIndirectCount` は、一つのパイプラインステートオブジェクトで動きます。1 万個のオブジェクトが 400 種類のシェーダーとブレンドの状態を使うなら、それでも 400 回の呼び出しが必要です。不透明なジオメトリはすべて一つの大きなシェーダーで描くか、ビジビリティバッファを使ってください。一つのパイプラインで `triangleID + instanceID` を書き込み、その後にフルスクリーンのコンピュートパスでマテリアルをシェーディングします。
- コンピュートパスと描画の間のバリアがない。グラフィックスキューは `OutDraws` と `DrawCounter` を読みます。`COMPUTE_SHADER → DRAW_INDIRECT` のパイプラインバリアがないと、それらを早すぎるタイミングで読んでしまうかもしれません。すると、ジオメトリが壊れたり、まったく描かれなかったり、GPU が止まったりします。
- 小さなゲームで使う。数千個までのオブジェクト（ほとんどの 2D ゲーム、様式化されたインディーゲーム、小さな屋内のアリーナ）なら、CPU での視錐台カリングとインスタンシングのほうが単純です。RenderDoc でのデバッグもしやすく、深度ピラミッドを待つ必要もありません。WebGL2 や OpenGL ES 3.0 のような古い環境では、コンピュートシェーダーと `DrawIndirectCount` がないので、選択肢はありません。
