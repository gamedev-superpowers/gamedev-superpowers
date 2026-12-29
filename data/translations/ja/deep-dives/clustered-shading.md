## 画面のタイルごとに一つのライトリストでは足りない理由

`1920 × 1080` のフレームには `2,073,600` 個のピクセルがあります。`500` 個の動的な点光源があると、単純なフォワードのシェーダーは毎フレーム `2,073,600 × 500 = 10 億 3,700 万` 回のライトの相互作用を計算します。オーバードロー（一つのピクセルが複数回シェーディングされること）がそこに加わります。ライトの多くは何も足しません。カメラの後ろにあるか、横に外れているか、ピクセルに届かないほど遠いからです。

タイル分割は、その仕事を減らします。画面を正方形のタイル（通常は `16 × 16` ピクセル）に分け、タイルごとに一つのライトのリストを作ります。平らなアリーナでは、これはよく機能します。しかし、一つのタイルの中に近いものと遠いものが同居すると、うまく機能しません。たとえばカメラから `2 m` の手すりと、`80 m` 先の路地の壁です。

```text
一つの 2D 画面タイルの側面図（一本の長い視線）：

カメラ -->  | 手すり (2 m) |   [何もない空中]   * * * *   | 路地 (80 m) | * *
            ^                                                         ^
            タイルは 2 m から 80 m までのライトを一つのリストに入れる
```

すると、手すりのすべてのピクセルが、78 m 先の街灯のループを回ることになります。クラスタードシェーディング（Olsson、Billeter、Assarsson、HPG 2012）は、タイルをさらにビュー深度（カメラからの距離）で分割します。これにより、ビューは ==クラスター==（froxel とも呼ばれる）と呼ばれるセルの 3D グリッドになります。手すりと路地は別々の深度スライスに入るので、各ピクセルは自分の深度に近いライトだけを調べます。

---

## 等間隔のスライスと対数スライス

カメラが `near = 0.1 m` から `far = 1000 m` まで見ていて、グリッドの深度スライスが `24` 個（`nz = 24`）あるとします。

線形のスライスでは、どのスライスも同じ深さです：`(1000 - 0.1) / 24 ≈ 41.66 m`。するとスライス `0` は `0.1 m` から `41.8 m` までに及び、これはプレイヤーが歩いて近づける範囲のほとんどです。スライス `10..23` は `416 m` より遠くにあり、照らすものがほとんどありません。

==対数スライス==（指数スライスとも呼ばれる）は、各スライスを、前のスライスより同じ倍率だけ深くします。これは遠近法に合っています。遠近法では、距離とともに物が小さくなるので、クラスターは手前から地平線まで、だいたい立方体の形を保ちます。スライス `i` は `near * pow(far / near, i / nz)` から始まります。

シェーダーには逆向きの計算が要ります。ピクセルの深度はわかっているので、そのスライスを探します。`viewZ` を正のビュー深度とすると、それは対数、スケール、バイアスからなります：

```text
i = floor(nz * log(viewZ / near) / log(far / near))
  = floor(log(viewZ) * sliceScale + sliceBias)
```

`near = 0.1 m`、`far = 1000 m`、`24` スライスでは、各スライスは前のものの `10000^(1/24) ≈ 1.468` 倍の深さになります：

| スライス | 近い Z (m) | 遠い Z (m) | 厚さ (m) |
| ---: | ---: | ---: | ---: |
| 0 | 0.10 | 0.15 | 0.05 |
| 4 | 0.46 | 0.68 | 0.22 |
| 8 | 2.15 | 3.16 | 1.01 |
| 12 | 10.00 | 14.68 | 4.68 |
| 16 | 46.42 | 68.13 | 21.71 |
| 23 | 681.29 | 1000.00 | 318.71 |

スライス `0..12` は最初の `14.7 m` を細かい刻みで覆い、スライス `16..23` は遠くの都市まで届きます。

> [!TIP] スケールとバイアスは一度だけ CPU で計算する
> `sliceScale = nz / log(far / near)` と `sliceBias = -nz * log(near) / log(far / near)` をユニフォームとして渡してください。するとスライスは `floor(log(viewZ) * sliceScale + sliceBias)` になります。結果を 0 から nz − 1 にクランプし、遠平面でも同じようにしてください。DOOM（2016）についてのスライドは、延長された近平面と遠平面で同じ式を示しています。

---

## リストがどれだけのメモリを使うか

例のグリッドは `16 × 9 × 24 = 3,456` 個のクラスターを持ちます。`1920 × 1080` では、それぞれが画面の `120 × 120` ピクセルを覆います。`32 × 18 × 24 = 13,824` 個のより細かいグリッドでは、タイルは `60 × 60` ピクセルです。最初のグリッドには次のバッファが要ります：

| バッファ | 要素の大きさ | 数（`16 × 9 × 24`） | 合計バイト数 |
| --- | ---: | ---: | ---: |
| `clusterAABBs`（ビュー空間の最小・最大） | 32 B（`vec4` × 2） | 3,456 | 110.6 KB |
| `clusterGrid`（`offset`、`count`） | 8 B（`u32` × 2） | 3,456 | 27.6 KB |
| `lightIndices`（全体の連続したリスト） | 4 B（`u32`） | 最大 3,456 × 64 | 884.7 KB |
| `lights`（位置、半径、色、強さ） | 32 B（`vec4` × 2） | 1,024 個のライト | 32.8 KB |

クラスターの周りの箱は、カメラから測られるので、カメラが動いても変わりません。変わるのは、ビュー空間にあるライトの位置だけです。グリッド、ビューポート、投影（近平面と遠平面の距離を含む）が変わったときは、箱を作り直してください。

---

## WGSL の三つの段階

1. ビュー空間で、各クラスターの周りに箱を作る。これは投影かグリッドが変わったときだけ繰り返す。
2. 点光源を各箱と照らし合わせ、当たったものを一つの共有リストに書き込む。これはフレームごとに一度走る。
3. フラグメントシェーダーで、ピクセルのクラスターを見つけ、各ライトを半径のところでゼロまで減衰させる。

各箱は AABB（軸に沿った境界箱）で、その面はカメラの軸に沿っています。この例は、負の Z を見る透視カメラと、標準の WebGPU の深度を想定しています。

各段階は、それぞれ独自のシェーダーモジュールに入れてください。二つのコンピュートの段階は、`ClusterParams` と `ClusterAABB` の宣言を共有します。フラグメントの補助関数には同じ `params` ユニフォームと、ライトとスパン用の読み取り専用ストレージのバインディングが要ります。

### クラスターの箱を作る

```wgsl
struct ClusterAABB {
    minPoint: vec4f,
    maxPoint: vec4f,
};

struct ClusterParams {
    invProj:    mat4x4f,
    gridSize:   vec3u,  // 例：(16, 9, 24)
    zNear:      f32,
    screenSize: vec2f,  // ピクセル
    zFar:       f32,
    _pad:       f32,
};

@group(0) @binding(0) var<uniform> params: ClusterParams;
@group(0) @binding(1) var<storage, read_write> aabbs: array<ClusterAABB>;

fn screenToView(screenXY: vec2f) -> vec3f {
    let ndc = vec4f(
        screenXY / params.screenSize * vec2f(2.0, -2.0) + vec2f(-1.0, 1.0),
        0.0, // WebGPU/D3D の [0, 1] NDC 深度での近平面
        1.0,
    );
    let view = params.invProj * ndc;
    return view.xyz / view.w;
}

// 原点からのビュー空間の光線と、平面 z = planeZ との交点を求める。
// 右手系のビュー空間は -Z を見るので、planeZ は負になる。
fn rayToZPlane(rayDir: vec3f, planeZ: f32) -> vec3f {
    return rayDir * (planeZ / rayDir.z);
}

@compute @workgroup_size(1, 1, 1)
fn build_aabbs(@builtin(global_invocation_id) id: vec3u) {
    if (any(id >= params.gridSize)) { return; }

    let tileSize = params.screenSize / vec2f(params.gridSize.xy);
    let minPx = vec2f(id.xy) * tileSize;
    let maxPx = minPx + tileSize;

    // WebGPU/D3D の画面原点は左上。screenToView は NDC のために Y を反転する。
    let minView = screenToView(minPx);
    let maxView = screenToView(maxPx);

    let nz = f32(params.gridSize.z);
    let ratio = params.zFar / params.zNear;
    let sliceNear = -params.zNear * pow(ratio, f32(id.z) / nz);
    let sliceFar  = -params.zNear * pow(ratio, f32(id.z + 1u) / nz);

    let p0 = rayToZPlane(minView, sliceNear);
    let p1 = rayToZPlane(minView, sliceFar);
    let p2 = rayToZPlane(maxView, sliceNear);
    let p3 = rayToZPlane(maxView, sliceFar);

    let idx = id.x + id.y * params.gridSize.x + id.z * params.gridSize.x * params.gridSize.y;
    aabbs[idx].minPoint = vec4f(min(min(p0, p1), min(p2, p3)), 0.0);
    aabbs[idx].maxPoint = vec4f(max(max(p0, p1), max(p2, p3)), 0.0);
}
```
```plain
画面に見えるすべてを小さな箱に分け、それぞれの箱がどこにあるかを求めます。箱ごとに一度走ります。

1. 画面を、たとえば横 16、縦 9 のタイルに切る。この箱が属するタイルの、向かい合う二つの角を見つける。
2. 二つの角を、カメラから始まる直線に変える。
3. 深度をスライスに切る。各スライスは、前のものより同じ倍率だけ厚いので、カメラに近いスライスは薄い。
4. 箱は、二本の直線がスライスの手前と奥を横切る場所です。その最小の角と最大の角を保存する。
```

### 各クラスターのライトを集める

```wgsl
struct PointLight {
    posRadius: vec4f,      // xyz = ビュー空間の位置、w = 半径
    colorIntensity: vec4f, // rgb = リニアの色、w = 強さ
};

struct ClusterSpan {
    offset: u32,
    count:  u32,
};

@group(0) @binding(0) var<uniform> params: ClusterParams;
@group(0) @binding(1) var<storage, read> aabbs: array<ClusterAABB>;
@group(0) @binding(2) var<storage, read> lights: array<PointLight>;
@group(0) @binding(3) var<storage, read_write> spans: array<ClusterSpan>;
@group(0) @binding(4) var<storage, read_write> lightIndices: array<u32>;
@group(0) @binding(5) var<storage, read_write> globalCounter: atomic<u32>;
@group(0) @binding(6) var<storage, read_write> overflowCount: atomic<u32>;

const MAX_LIGHTS_PER_CLUSTER: u32 = 64u;

fn sphereIntersectsAABB(center: vec3f, radius: f32, bmin: vec3f, bmax: vec3f) -> bool {
    let closest = clamp(center, bmin, bmax);
    let d = center - closest;
    return dot(d, d) <= radius * radius;
}

@compute @workgroup_size(64, 1, 1)
fn cull_lights(@builtin(global_invocation_id) gid: vec3u) {
    let clusterCount = params.gridSize.x * params.gridSize.y * params.gridSize.z;
    let c = gid.x;
    if (c >= clusterCount) { return; }

    let bmin = aabbs[c].minPoint.xyz;
    let bmax = aabbs[c].maxPoint.xyz;
    let totalLights = arrayLength(&lights);
    let maxIndices = arrayLength(&lightIndices);

    var localList: array<u32, MAX_LIGHTS_PER_CLUSTER>;
    var count: u32 = 0u;
    var overflowed = false;

    for (var i: u32 = 0u; i < totalLights; i++) {
        let l = lights[i];
        if (sphereIntersectsAABB(l.posRadius.xyz, l.posRadius.w, bmin, bmax)) {
            if (count < MAX_LIGHTS_PER_CLUSTER) {
                localList[count] = i;
                count++;
            } else {
                overflowed = true;
            }
        }
    }

    let offset = atomicAdd(&globalCounter, count);
    if (overflowed || offset + count > maxIndices) {
        atomicAdd(&overflowCount, 1u);
        spans[c] = ClusterSpan(0u, 0xffffffffu);
        return;
    }

    for (var j: u32 = 0u; j < count; j++) {
        lightIndices[offset + j] = localList[j];
    }
    spans[c] = ClusterSpan(offset, count);
}
```
```plain
箱ごとにライトのリストを作ります。ピクセルは、自分に届くライトだけを見ます。

1. 各ライトについて、箱の中でそのライトに最も近い点を求める。その点がライトの届く範囲にあれば、ライトをリストに入れる。リストには 64 個まで入る。
2. すべてのリストは、一つの長い配列を共有する。共有のカウンターが、箱ごとに配列の一部を割り当てるので、二つの箱が同じ場所へ書くことはない。
3. リストをそこへコピーし、どこから始まり、どれだけの長さかを記録する。
4. リストか配列が満杯なら、代わりに箱に印を付け、その数を数える。描画のコードは、この箱のすべてのライトを順に調べる。遅いが正しい。
```

スパンの数 `0xffffffffu` は、あふれたクラスターを示します。そのクラスターについては、インデックスのバッファを飛ばし、ローカルのライトすべてをループしてください。各ディスパッチの前に `globalCounter` と `overflowCount` を `0` に戻し、クラスターの数 × クラスターごとの上限が、符号なしカウンターの範囲に収まるようにしてください。ライトが `1,024` 個を超える場合は、64 個ずつのバッチで `var<workgroup>` のメモリへコピーします。するとワークグループのスレッドは、ビデオメモリから再度取ってくる代わりに、各ライトの読み取りを共有できます。

### ピクセルのクラスターを見つけ、そのライトを減衰させる

```wgsl
fn clusterIndex(fragCoord: vec2f, viewZPos: f32, sliceScale: f32, sliceBias: f32) -> u32 {
    let tile = vec2u(clamp(
        fragCoord / (params.screenSize / vec2f(params.gridSize.xy)),
        vec2f(0.0),
        vec2f(params.gridSize.xy - vec2u(1u)),
    ));
    let slice = u32(clamp(
        floor(log(max(viewZPos, params.zNear)) * sliceScale + sliceBias),
        0.0,
        f32(params.gridSize.z - 1u),
    ));
    return tile.x
        + tile.y * params.gridSize.x
        + slice * params.gridSize.x * params.gridSize.y;
}

// Karis（SIGGRAPH 2013）のなめらかな窓。減衰が半径でちょうどゼロになるように。
fn pointLightAttenuation(dist: f32, radius: f32) -> f32 {
    let invSq = 1.0 / max(dist * dist, 1e-4);
    let r4 = pow(dist / radius, 4.0);
    let window = pow(clamp(1.0 - r4, 0.0, 1.0), 2.0);
    return invSq * window;
}
```
```plain
これらのリストで描くための二つの補助関数です。

1. 最初の関数は、ピクセルがどの箱にあるかを見つけます。タイルは画面上の位置から決まり、スライスは深度の対数から決まります。だから探索は要りません。
2. 二つ目の関数は、距離でライトがどれだけ強いかを示します。本物の光はゼロに届きません。この曲線は、ライトの届く範囲ちょうどでゼロになるように曲げられています。そうしないと、ライトが切れる場所が見えてしまいます。
```

---

## 何がうまくいかないか

1. ライトが止まるところに四角い縁ができる。`1 / d²` は決してゼロにならない。上のなめらかな窓がないと、隣のクラスターから抜けたライトは、二つの境界で終わってしまい、そこで `1 / d²` はまだゼロより大きい。
2. ライトが欠ける。クラスターが `MAX_LIGHTS_PER_CLUSTER` を超えるライトを持つと、あるいは共有のインデックスのバッファが満杯になると、短くなったリストは後のものを落とす。そのため暗い長方形が残りがちで、カメラを回すと照明がちらつく。あふれた数を数え、デバッグ表示でクラスターごとのライトの数をヒートマップとして表示する。
3. 上限のないライト。画面全体を覆うローカルのライトは、すべてのクラスターに入ってしまう。すべてのローカルのライトに有限の半径を与え、指向性のライトはクラスターのループの外で扱う。
4. ビュー空間の Z の符号の間違い。このカメラでは、`-viewPosition.z` を使う。マイナスの符号がないと、対数の前のクランプで、見えるすべての点が近平面へ移ってしまう。
5. 遅延レンダラーの透明な面。クラスタードのフォワードシェーディング（Unity URP と Godot の Forward+）は、不透明な面と透明な面を同じクラスターのバッファから照らし、ハードウェアの MSAA を保つ。遅延レンダラーでは、透明なものにはやはりフォワードのパスが要る。
6. 大きすぎる箱。傾いたクラスターの周りの、軸に沿った箱は、クラスターそのものより大きい。深いスライスや広い視野では、クラスターの外にあるライトでも、その箱に触れてリストを長くすることがある。クラスターの平面に対する判定や、より小さいタイルが、それを減らす。
