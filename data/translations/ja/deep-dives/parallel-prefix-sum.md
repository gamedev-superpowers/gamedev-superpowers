## この要素より前に生きている粒子が何個あるか

100 万個の粒子があり、どれが生きているかを決めるコンピュートシェーダーがあります。生きている粒子は、バッファの中で隣り合って並ぶべきです。そうすれば、一回の間接描画で描けます。生きている粒子はそれぞれ、どこに書けばよいかを知る必要があります。その粒子の位置は、自分より前にある生きた粒子の数です。すべての要素について同時にその数を求めるのが、==prefix sum（前置和）== つまり ==scan（スキャン）== です。

```text
alive:   1 0 1 1 0 0 1 1
slot:    0 1 1 2 3 3 3 4     排他的スキャン: 自分より前にあるものの合計
total:   5
```

CPU では、これは五行のループです。何万ものスレッドがある GPU では、不可能に見えます。どの出力も、それより前のすべての入力に依存するからです。それでも実行できます。ストリームの圧縮、基数ソート、GPU のパーティクルエミッター、ライトリスト、GPU のカリング、ヒストグラム平坦化、疎なボクセルの構築は、すべてこれに頼っています。どの場合も、各スレッドは自分専用の出力位置を必要とし、スキャンは数回の短いディスパッチですべての位置を見つけます。

---

## 行を足し合わせる三つの方法

素直なループは、`n − 1` 歩で `n − 1` 回の足し算が必要です。足し算は無駄になりませんが、並列には動きません。

Hillis と Steele の方法は、最も単純な並列版です。ステップ `d` で、すべての要素は `2^d` 個左の要素を足します。`log2(n)` ステップの後、各要素は自分までのすべての和を持ちます。100 万要素でも、わずか 20 ステップです。ただ、どのステップでもほぼすべての要素に触れるので、合計は約 `n × log2(n)` 回の足し算、つまり 100 万ではなく 2,000 万回になります。

Blelloch の方法（1990）は作業効率が良く、ループとほぼ同じ数の足し算で済みます。行を木の底と見なし、その木を二回たどります。

1. 上方向のスイープ（reduce）。ペアを足し、次にペアのペアを足し、途中の和をその場に保存します。最後の要素が合計を持つことになります。
2. 下方向のスイープ。最後の要素を 0 にしてから、木を下にたどります。各ノードは自分の値を左の子に渡し、`値 + 元の左の子` を右の子に渡します。

これは `2 × log2(n)` ステップと約 `2n` 回の足し算です。ループの二倍の仕事量ですが、木の一つの階層にあるすべてのノードは並列に動きます。

| n = 1,048,576 | ステップ（深さ） | 足し算（仕事量） |
| --- | --- | --- |
| 逐次 | 1,048,575 | 1,048,575 |
| Hillis–Steele | 20 | ≈ 1,990 万 |
| Blelloch | 40 | ≈ 210 万 |

GPU では、足し算はバンド幅と電力を使い、ステップはバリアを使います。256 スレッドの一つのワークグループの中では、Hillis と Steele の余分な足し算は安く、単純なコードのほうが勝つことも多いです。100 万要素では、作業効率の良い版だけが追いつけます。

---

## CPU での Blelloch のスキャン

まず CPU でアルゴリズムを書き、素直なループと比べて確かめてください。GPU 版は、同じインデックス計算で、ステップの間にバリアを置くだけです。

```js
// 排他的 Blelloch スキャン、その場で計算。任意の長さに対応: 2 の冪に埋める。
function blellochScan(input) {
  let n = 1; while (n < input.length) n <<= 1;
  const a = new Uint32Array(n); a.set(input);
  // 上方向のスイープ: ストライド 1, 2, 4, ...
  for (let s = 1; s < n; s <<= 1)
    for (let i = 2 * s - 1; i < n; i += 2 * s) a[i] += a[i - s];        // このループの各 i は並列に動く
  const total = a[n - 1];
  a[n - 1] = 0;
  // 下方向のスイープ: ストライド n/2, n/4, ..., 1
  for (let s = n >> 1; s >= 1; s >>= 1)
    for (let i = 2 * s - 1; i < n; i += 2 * s) { const t = a[i - s]; a[i - s] = a[i]; a[i] += t; }
  return { scan: a.subarray(0, input.length), total };
}

function sequentialScan(input) {
  const out = new Uint32Array(input.length); let sum = 0;
  for (let i = 0; i < input.length; i++) { out[i] = sum; sum += input[i]; }
  return { scan: out, total: sum };
}

// 2 の冪でないものを含め、ランダムなサイズで試す
for (let trial = 0; trial < 200; trial++) {
  const n = 1 + Math.floor(Math.random() * 5000);
  const v = Uint32Array.from({ length: n }, () => Math.floor(Math.random() * 4));
  const A = blellochScan(v), B = sequentialScan(v);
  if (A.total !== B.total || A.scan.some((x, i) => x !== B.scan[i])) throw new Error('mismatch at n=' + n);
}
console.log('blelloch scan matches the loop');
```
```plain
数の列を、途中までの合計の列に変えます。各場所は、自分より前にあるすべての数の和を受け取ります。多くのワーカーで仕事を分け合えるように書かれています。

1. 上りでは、数をペアで足し、次にペアのペアを足します。最後の場所がすべての和を持つまで続けます。
2. この合計を取っておき、その場所には 0 を書きます。
3. 下りでは、最も大きなグループから最も小さなグループへ進みます。各グループで、二つの場所が入れ替わって足されます。これで、正しい合計がリスト全体に行き渡ります。
4. 比較のための素直な方法もあります。数を一つずつ順に足すものです。二つは、ランダムな 200 個のリストで一致します。
```

---

## 一つのワークグループで 512 要素をスキャンする

各スレッドは、二つの要素を共有メモリに読み込みます。共有メモリは、そのワークグループの小さく速いメモリです。木はそこで動き、バリアが各階層の間を区切ります。この WGSL のカーネルは、ワークグループごとに 512 個の数をスキャンし、各ブロックの合計を二つ目のバッファに書きます。

```wgsl
const N: u32 = 512u;                       // ワークグループごとの要素数、スレッドごとに 2 つ
@group(0) @binding(0) var<storage, read>       src:  array<u32>;
@group(0) @binding(1) var<storage, read_write> dst:  array<u32>;
@group(0) @binding(2) var<storage, read_write> sums: array<u32>;   // ワークグループごとに一つの合計
var<workgroup> t: array<u32, 512>;

@compute @workgroup_size(256)
fn scan_block(@builtin(local_invocation_index) li: u32, @builtin(workgroup_id) wg: vec3u) {
  let base = wg.x * N;
  let len = arrayLength(&src);
  // 二つの要素を読み込み、末尾は 0 で埋める（早く return しない: 全スレッドが各バリアに到達しなければならない）
  t[2u * li]      = select(0u, src[base + 2u * li],      base + 2u * li      < len);
  t[2u * li + 1u] = select(0u, src[base + 2u * li + 1u], base + 2u * li + 1u < len);

  // 上方向のスイープ
  var offset = 1u;
  for (var d = N >> 1u; d > 0u; d >>= 1u) {
    workgroupBarrier();
    if (li < d) {
      let ai = offset * (2u * li + 1u) - 1u;
      let bi = offset * (2u * li + 2u) - 1u;
      t[bi] += t[ai];
    }
    offset <<= 1u;
  }
  // ブロックの合計を保存し、根を 0 にする
  if (li == 0u) { sums[wg.x] = t[N - 1u]; t[N - 1u] = 0u; }

  // 下方向のスイープ
  for (var d = 1u; d < N; d <<= 1u) {
    offset >>= 1u;
    workgroupBarrier();
    if (li < d) {
      let ai = offset * (2u * li + 1u) - 1u;
      let bi = offset * (2u * li + 2u) - 1u;
      let x = t[ai]; t[ai] = t[bi]; t[bi] += x;
    }
  }
  workgroupBarrier();
  if (base + 2u * li      < len) { dst[base + 2u * li]      = t[2u * li]; }
  if (base + 2u * li + 1u < len) { dst[base + 2u * li + 1u] = t[2u * li + 1u]; }
}
```
```plain
グラフィックスカードでも同じことをします。256 人のワーカーのチームが、512 個の数のブロックを扱います。

1. 各ワーカーは数を二つ読み込みます。リストの端を過ぎたら 0 を取り、そこに留まります。全員が各集合点に来なければならないからです。
2. 前と同じように上ります。各ラウンドで、仕事のあるワーカーは半分に減ります。
3. ブロックの合計を保持します。後ろのブロックは、自分より前に何があったかを知る必要があるからです。そのうえで、最後の場所を 0 にします。
4. 前と同じように下り、結果を書き出します。
```

インデックスのパターンは GPU Gems 3 のもの（Harris、Sengupta、Owens、2007）です。NVIDIA と AMD のハードウェアでは、共有メモリはバンクに分かれていて、各バンクは一度に一つのアクセスしか処理しません。木の深い階層では、使う要素が 2 の冪だけ離れています。すると、その多くが同じバンクに入り、スレッドが互いを待つことになります。この章の解決策は、16 要素ごとに空きスロットを一つ残すことです。2007 年のハードウェアにはバンクが 16 個あったので、隣り合うスレッドが別々のバンクに入るようになります。今の 32 バンクでは、`index + (index >> 5)` です。

---

## ワークグループより大きい配列

ワークグループは自分のブロックをスキャンできますが、一つのディスパッチの中ではブロック同士が互いを待つことはできません。古典的な答えは三回のディスパッチです。

1. ブロックをスキャンします。上のカーネルが、各ブロックを単独でスキャンし、その合計を `sums` に書きます。
2. ブロックの合計をスキャンします。1,048,576 個の要素は、512 個ずつの 2,048 ブロックです。もう一つのワークグループ（または再帰呼び出し）が、その 2,048 個の合計をスキャンします。
3. 足します。各要素が、自分のブロックのスキャン済みの合計を足します。

メモリの転送量が限界になります。データを二回読み、二回書くので、約 `4n` 回の要素の移動です。単純なコピーは `2n` です。Merrill と Garland の ==decoupled look-back（切り離されたルックバック）== （2016）は、一回のパスで済ませます。各ブロックは合計が出るとすぐにそれを公開します。次に、前のブロックが公開した値をさかのぼって足し、それまでのすべてを既に含む値が見つかるまで続けます。彼らの CUB の実装は、同じデータを memcpy するのとほぼ同じ速さに届きます。

落とし穴は移植性です。ルックバックでは、あるブロックが、別のブロックが書く値をループで待ちます。そのため、その別のブロックはどこかで実行されなければなりません。NVIDIA の CUDA はこれを保証します。Vulkan、Metal、WebGPU はこれを約束しません（調べる用語は forward progress です）。Raph Levien（2021）は、ルックバックがすべての GPU と API で終わるとは限らない理由と、移植可能にするために必要なことを解説しています。移植できるコードなら、三回のディスパッチ版が安全な既定です。プラットフォームが進行を保証し、効果を計測して確かめられたときだけ、一回のパスを使ってください。

---

## 生きている粒子を詰める

詰めることは、ストリームの圧縮と呼ばれます。「生きている」フラグの排他的スキャンがあれば、二行で書けます。

```wgsl
// alive[] を slot[] にスキャンした後
if (alive[i] == 1u) { packed[slot[i]] = particles[i]; }
// 描画数は slot[n-1] + alive[n-1]。間接引数バッファに直接書く
```
```plain
粒子のリストの隙間を詰めます。生きている粒子はそれぞれ、自分より前に生きている粒子が何個あるかを知っており、その数が新しい場所になります。二つの粒子が同じ場所になることはないので、全員が同時に動けます。
```

これにはアトミックは要らず、数が GPU の外に出ることもありません。順番は安定しています。生き残った粒子は互いの相対的な位置を保つので、透明な表面のソートや決定性にとって重要です。基数ソートも桁ごとに同じことをします。桁のヒストグラムをスキャンすると、どのキーも自分の出力スロットを知ります。

---

## 失敗の仕方

- 包含と排他を取り違える。排他的スキャンは、要素より前のすべてを足し、包含的スキャンは要素自身も足します。圧縮には排他的スキャンが必要です。包含的スキャンでは、生き残った粒子はすべて一つ右にずれ、先頭のスロットは空のままになり、最後の書き込みは配列の端を越えます。
- バリアの前で return する。配列の端を過ぎたために `workgroupBarrier()` を飛ばすスレッドは、グループ全体を未定義にします。ドライバによっては止まってしまいます。上のように、代わりに 0 で埋めてください。
- オーバーフロー。32 ビットの数は 42 億 9,000 万を超えるとあふれます。バイトサイズの合計は、数の合計よりも早くその値に達します。64 ビットを使うか、バイトより大きい単位で数えてください。
- CPU で結果を読む。同じフレーム内で `total` を JavaScript や C++ に戻すと、パイプラインが止まります。代わりに間接引数バッファに書いてください。
- 共有メモリの使いすぎ。512 個の `u32` は 2 KB で、どこでも問題ありません。1,024 個の `vec4` や 4,096 個の `u32` は、WebGPU が保証する 16 KB をすでに使い切ります。大きいブロックは、同時にコアに載せられるワークグループが少なくなることも意味します。

---

## 出典

- Guy E. Blelloch, *Prefix Sums and Their Applications*, CMU technical report, 1990: https://www.cs.cmu.edu/~guyb/papers/Ble93.pdf
- Mark Harris, Shubhabrata Sengupta, John D. Owens, *Parallel Prefix Sum (Scan) with CUDA*, GPU Gems 3 chapter 39, 2007: https://developer.nvidia.com/gpugems/gpugems3/part-vi-gpu-computing/chapter-39-parallel-prefix-sum-scan-cuda
- Duane Merrill, Michael Garland, *Single-pass Parallel Prefix Scan with Decoupled Look-back*, NVIDIA technical report, 2016: https://research.nvidia.com/publication/2016-03_single-pass-parallel-prefix-scan-decoupled-look-back
- Raph Levien, *Prefix sum on portable compute shaders*, 2021: https://raphlinus.github.io/gpu/2021/11/17/prefix-sum-portable.html
