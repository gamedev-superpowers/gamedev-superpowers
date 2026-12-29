## 汎用ヒープが請求してくる二つの代金

`malloc` と `free`（または `new` と `delete`）をすべてに使うゲームは、二重に代金を払うことになります。

一つ目の代金は ==時間== です。汎用アロケータは、どんなサイズでも、どんな順番で解放されても、どのスレッドからでも受け付けなければなりません。そのため、フリーリストを持ち、ブロックを分割・結合し、ロックを取ります。下のプログラムでは、Windows の C ランタイムの `malloc` で 1 フレームあたり 2,000 回の小さな確保を行うと、5 回の実行で 1 回あたり 140〜370 ナノ秒かかりました。フレームの終わりにはどのみち全部捨てられるメモリのために、1 フレームあたり 0.25〜0.75 ミリ秒を使っていることになります。

二つ目の代金は ==断片化== です。短命のブロックと長命のブロックが入り混じり、短いものが解放されると、長いものが孤立した島として残ります。空きメモリは存在するのに、一続きにはなりません。下のシミュレーションでは、空きブロックが 195 個あるのに、46 ブロックの確保に失敗しました。最大の空き領域が 28 ブロックしかなかったためです。メモリ予算が固定のコンソールでは、これは遊び始めて 1 時間ほどでクラッシュになります。

どちらの代金も、同じ間違いから生じます。寿命を知らないアロケータに、寿命がすでにわかっているオブジェクトを管理させていることです。

---

## ゲームは寿命を知っている

ゲームの確保を寿命で分けると、ほとんどが少数の区分に入ります。

| 寿命 | 例 | アロケータ |
| --- | --- | --- |
| 1 フレーム | HUD の文字列、経路探索の結果、カリングのリスト、コマンドバッファ | ==フレームアリーナ== を毎フレームリセット |
| 2 フレーム | GPU やジョブが、書いたフレームの後で読むデータ | フレームアリーナを二つ、交互に使う |
| 1 レベル | レベルのジオメトリ、ナビメッシュ、スポーンされた小道具 | レベルアリーナ。アンロード時にリセット |
| 多数・短命・サイズ一定 | 弾、パーティクル、敵、サウンドのボイス | 固定サイズのスロットの ==プール== |
| 実行全体 | エンジンのシステム、アセットのレジストリ | 起動時に一度だけ確保 |
| 不明 | ユーザー生成コンテンツ、エディタツール | 汎用ヒープ（それでも役に立つ） |

David Hanson は 1990 年にアリーナの考え方を述べました。寿命ごとに確保をまとめ、そのまとまりをまとめて解放するという考え方です。Naughty Dog のエンジンは、そのフレームを使うすべての処理が終わった後にまとめて解放される、タグ付きのフレームごとのヒープの上でジョブシステムを動かしていました（Christian Gyrling, GDC 2015）。Unity は同じ考え方を C# に `Allocator.Temp`、`TempJob`、`Persistent` として公開しています。

---

## 完全なプログラム

どの C11 コンパイラでもビルドできます。`cc -std=c11 -O2 -DNDEBUG arena.c -o arena` で、AddressSanitizer と UBSan の下でも問題なく動きます。（ここの数値は、Windows の C ランタイムの `malloc` にリンクした `zig cc` で測ったものです。他のプラットフォームのアロケータは違うので、お使いの環境で実行してください。）

```c
// アリーナ、プール、最初適合ヒープを並べて示す。ビルド: cc -O2 arena.c -o arena && ./arena
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <assert.h>
#include <time.h>

// ---------- アリーナ: 前にしか進まないポインタ ----------
typedef struct { uint8_t *base; size_t cap, used, peak; } Arena;

Arena arena_make(size_t cap) { Arena a = { malloc(cap), cap, 0, 0 }; assert(a.base); return a; }

void *arena_push(Arena *a, size_t size, size_t align) {      // align は 2 の冪であること
    size_t start = (a->used + (align - 1)) & ~(align - 1);
    if (start + size > a->cap) return NULL;                   // 空きがない: 呼び出し側が決める（デバッグではassert）
    a->used = start + size;
    if (a->used > a->peak) a->peak = a->used;
    return a->base + start;
}
#define PUSH(a, T, n) ((T *)arena_push((a), sizeof(T) * (n), _Alignof(T)))

size_t arena_mark(Arena *a) { return a->used; }
void arena_reset_to(Arena *a, size_t mark) {
#ifndef NDEBUG
    memset(a->base + mark, 0xCD, a->used - mark);             // 毒を入れる: 古いポインタはすぐにゴミを読む
#endif
    a->used = mark;
}

// ---------- プール: 固定サイズのスロット。空きリストは空きスロットの中を通る ----------
typedef struct { uint32_t index, gen; } Handle;               // gen は解放後の使用を検出する
typedef struct { uint8_t *slots; uint32_t *gen; size_t slot_size; uint32_t count, free_head, live; } Pool;
#define POOL_END 0xFFFFFFFFu

Pool pool_make(size_t slot_size, uint32_t count) {
    if (slot_size < sizeof(uint32_t)) slot_size = sizeof(uint32_t);
    Pool p = { malloc(slot_size * count), calloc(count, sizeof(uint32_t)), slot_size, count, 0, 0 };
    for (uint32_t i = 0; i < count; i++) *(uint32_t *)(p.slots + i * slot_size) = i + 1 < count ? i + 1 : POOL_END;
    return p;
}
Handle pool_alloc(Pool *p) {
    if (p->free_head == POOL_END) return (Handle){ POOL_END, 0 };
    uint32_t i = p->free_head;
    p->free_head = *(uint32_t *)(p->slots + i * p->slot_size);
    p->live++;
    return (Handle){ i, p->gen[i] };
}
void *pool_get(Pool *p, Handle h) { return h.index < p->count && p->gen[h.index] == h.gen ? p->slots + h.index * p->slot_size : NULL; }
void pool_free(Pool *p, Handle h) {
    if (!pool_get(p, h)) return;                              // 二重解放や古いハンドルは無視する
    p->gen[h.index]++;
    *(uint32_t *)(p->slots + h.index * p->slot_size) = p->free_head;
    p->free_head = h.index; p->live--;
}

// ---------- 64 バイトのブロックに対する最初適合ヒープ。断片化を観察するため ----------
#define BLOCKS 2560                                           // 64 バイトのブロック 2,560 個 = 160 KB
typedef struct { uint8_t used[BLOCKS]; uint64_t scanned; } Heap;
int heap_alloc(Heap *h, int n) {
    int run = 0;
    for (int i = 0; i < BLOCKS; i++) { h->scanned++; run = h->used[i] ? 0 : run + 1;
        if (run == n) { memset(h->used + i - n + 1, 1, n); return i - n + 1; } }
    return -1;
}
void heap_free(Heap *h, int at, int n) { memset(h->used + at, 0, n); }
int free_blocks(Heap *h) { int n = 0; for (int i = 0; i < BLOCKS; i++) n += !h->used[i]; return n; }
int largest_free(Heap *h) { int best = 0, run = 0; for (int i = 0; i < BLOCKS; i++) { run = h->used[i] ? 0 : run + 1; if (run > best) best = run; } return best; }

static uint32_t rng = 12345;
static uint32_t rnd(void) { rng ^= rng << 13; rng ^= rng >> 17; rng ^= rng << 5; return rng; }
static double now(void) { struct timespec t; timespec_get(&t, TIME_UTC); return t.tv_sec + t.tv_nsec * 1e-9; }

int main(void) {
    enum { FRAMES = 2000, PER_FRAME = 2000 };

    // 1. 速度: 同じフレームごとの一時確保を malloc/free とアリーナで行う。
    static void *ptrs[PER_FRAME];
    double t0 = now(); uint64_t sink = 0;
    for (int f = 0; f < FRAMES; f++) {
        for (int i = 0; i < PER_FRAME; i++) { size_t n = 16 + rnd() % 241; ptrs[i] = malloc(n); ((uint8_t *)ptrs[i])[0] = (uint8_t)i; }
        for (int i = 0; i < PER_FRAME; i++) { sink += ((uint8_t *)ptrs[(i * 7919) % PER_FRAME])[0]; }
        for (int i = 0; i < PER_FRAME; i++) free(ptrs[(i * 7919) % PER_FRAME]);   // ばらばらの順番で解放
    }
    double t_malloc = now() - t0;
    Arena frame = arena_make(1 << 20);
    t0 = now();
    for (int f = 0; f < FRAMES; f++) {
        size_t m = arena_mark(&frame);
        for (int i = 0; i < PER_FRAME; i++) { size_t n = 16 + rnd() % 241; ptrs[i] = arena_push(&frame, n, 16); ((uint8_t *)ptrs[i])[0] = (uint8_t)i; }
        for (int i = 0; i < PER_FRAME; i++) { sink += ((uint8_t *)ptrs[(i * 7919) % PER_FRAME])[0]; }
        arena_reset_to(&frame, m);                                                  // 一回の書き込みで 2,000 個すべてを解放
    }
    double t_arena = now() - t0;
    double per = 1e9 / ((double)FRAMES * PER_FRAME);
    printf("malloc+free: %.1f ns per allocation\narena:       %.1f ns per allocation (peak %zu KB)\n",
           t_malloc * per, t_arena * per, frame.peak / 1024);

    // 2. 断片化: 長命の敵と短命の一時データが一つの最初適合ヒープを共有する。
    Heap heap = {0}; int fails = 0;
    typedef struct { int at, n, ttl; } Block;
    static Block live[4096]; int nlive = 0;
    for (int f = 0; f < 600; f++) {
        if (rnd() % 2) { int at = heap_alloc(&heap, 4); if (at < 0) fails++; else live[nlive++] = (Block){ at, 4, 200 + rnd() % 400 }; }
        for (int k = 0; k < 24; k++) { int n = 1 + rnd() % 48; int at = heap_alloc(&heap, n);
            if (at < 0 && !fails++) printf("first failure, frame %d: wanted %d blocks, %d of %d free, largest run %d\n",
                                           f, n, free_blocks(&heap), BLOCKS, largest_free(&heap));
            if (at < 0) continue; else live[nlive++] = (Block){ at, n, 1 + rnd() % 3 }; }
        for (int i = 0; i < nlive; ) { if (--live[i].ttl <= 0) { heap_free(&heap, live[i].at, live[i].n); live[i] = live[--nlive]; } else i++; }
    }
    printf("first-fit heap after 600 frames: %d failed allocations, %.0f blocks scanned per allocation\n",
           fails, (double)heap.scanned / (600 * 24.5));

    // 3. プール: 再利用されてもハンドルは安全に扱える。
    Pool enemies = pool_make(96, 256);
    Handle a = pool_alloc(&enemies); pool_free(&enemies, a);
    Handle b = pool_alloc(&enemies);                                                // a のスロットを再利用する
    printf("pool: slot reused %s, stale handle %s, live %u\n", a.index == b.index ? "yes" : "no",
           pool_get(&enemies, a) ? "still valid (bug)" : "rejected", enemies.live);
    return (int)(sink & 0);
}
```
```plain
メモリを渡す三つの方法と、その間の競争です。

1. アリーナはメモ帳のようなものです。ページの次の空いた部分を渡し、一度渡した部分は決して取り戻しません。フレームの終わりには、ページ全体を一度に消します。
2. プールは同じ大きさの箱を並べた棚で、敵のように出入りするものに使います。戻ってきた箱は再び使われます。各箱は何度再利用されたかを数えるので、古い借用は認識されて拒否されます。
3. ヒープは任意のサイズの部分を渡し、そのたびに空きを探します。時間が経つと空きメモリは小さな隙間に分かれ、大きな部分はどの隙間にも入らなくなります。
4. プログラムは、アリーナと通常の `malloc` の速度を比べ、空きメモリが十分あるのにヒープが失敗した回数を数え、プールが古い借用を拒否することを確かめます。
```

### 出力

```text
malloc+free: 370.8 ns per allocation
arena:       14.3 ns per allocation (peak 292 KB)
first failure, frame 527: wanted 46 blocks, 195 of 2560 free, largest run 28
first-fit heap after 600 frames: 1 failed allocations, 1014 blocks scanned per allocation
pool: slot reused yes, stale handle rejected, live 1
```

5 回の実行で、同じ 1 フレームあたり 2,000 回の確保について、アリーナは `malloc` と `free` の組み合わせより 18〜34 倍速くなりました（4.8〜16.8 ナノ秒に対して 139〜371 ナノ秒。ばらつきは機械の他の負荷によるもので、比率は保たれました）。静かな機械で MSVC でビルドした後の実行では、70 ナノ秒に対して 2.1 ナノ秒、33 倍でした。アリーナの時間の大部分は確保そのものではなく、ランダムなサイズの計算と書き込みです。`arena_push` は、加算、マスク、比較だけです。2,000 個すべての解放は、一回の書き込みです。

最初適合ヒープは、もう一つの代金を示しています。長命の敵が一時データの間に挟まると、確保のたびに約 1,000 ブロックをたどってから隙間を見つけます。フレーム 527 では、空きメモリが必要量の 4 倍あるのに、46 ブロックの要求が失敗しました。アリーナは探すこともなく、断片化することもありません。中のものは個別には解放されないからです。

---

## それぞれの仕組み

### アリーナ
アリーナは、メモリのブロックと一つのオフセットです。確保するには、オフセットを配置の境界まで切り上げ（`(used + align - 1) & ~(align - 1)` は、配置が 2 の冪なので成り立ちます）、そのアドレスを渡し、要求の分だけオフセットを進めます。解放するには、オフセットを戻します。`arena_mark` と `arena_reset_to` で範囲を作れます。マークを取り、一時的な作業をして、マークに戻します。==フレームアリーナ== は、毎フレームの終わりにリセットするだけの同じものです。

サイズは計測で決めてください。プログラムは ==最高水位== （この例では `peak`、292 KB）を記録します。プレイテストで見た最悪の値の約 1.5 倍を確保して出荷し、`arena_push` が失敗したら、すべてのビルドで必ず assert してください。

### プール
プールは、同じ大きさのスロットの配列です。空きスロットは連結リストを作り、そのリンクは空きスロットの *内側* に保存されるので、空きリストに余分なメモリはかかりません。確保はリストの先頭を取り出し、解放はスロットを先頭に戻します。どちらも O(1) で、解放された穴は次の要求とちょうど同じ大きさになります。

プールはポインタではなく ==ハンドル== を渡します。スロットのインデックスと世代番号の組です。スロットを解放すると世代が増えるので、再利用されたスロットへの古いハンドルは一致しなくなり、`pool_get` は他人の敵ではなく NULL を返します。出力の最後の行が、まさにそれを確かめています。

---

## 失敗の仕方

### 1. アリーナより長生きするポインタ
アリーナの典型的なバグです。あるシステムが、フレームアリーナで確保したもの（経路や文字列）へのポインタを保持し、リセットの後の次のフレームでそれを読みます。メモリはまだマップされているので、クラッシュはしません。ただ、次のフレームのデータが入っているだけです。そのため `arena_reset_to` は、デバッグビルドで解放されたバイトを `0xCD` で埋めます。古い読み取りが、まれな間違いではなく、すぐに明らかなゴミの値になるようにするためです。データを生き残らせる必要があるなら、より長寿命のアリーナにコピーするか、フレームアリーナを二つ交互に使い、データが正確に二フレーム生きるようにしてください。

### 2. 推測によるサイズ
あふれたアリーナには、代わりの手段がありません。すべてのアリーナの最高水位を追跡し、デバッグのオーバーレイに表示し、`arena_push` が NULL を返したら、すべてのビルドで大きな失敗として止めてください。`malloc` への黙ったフォールバックは、あふれを隠し、再び断片化を引き起こすまで気づかせません。

### 3. 実行されないデストラクタ
アリーナをリセットしても、デストラクタは呼ばれません。C++ では、ほかのリソースを所有するオブジェクト（`std::string`、ファイルハンドル、参照カウント）は、アリーナがリセットされるとリークします。アリーナの中身は、デストラクタを必要としないものに限るか、アリーナごとに小さなクリーンアップのコールバックのリストを持ち、リセット時に実行してください。

### 4. スレッド間でのアリーナ共有
バンプアロケータが速いのは、他に誰もオフセットに触らないからです。ワーカースレッドごとに自分のフレームアリーナを持たせるか、複数のスレッドで一つを共有しなければならないなら、アトミックな加算でオフセットを進めてください（その場合、競合が戻ってきます）。プールも同じ注意が必要です。スレッドごとの空きリストにするか、ABA 問題を避けるために先頭に世代を持たせたロックフリーのリストにします。

### 5. 一つのアロケータで寿命を混ぜる
毎フレームのごみも受け取るレベルアリーナは、レベルが終わるまで毎フレーム大きくなります。一つの長命のオブジェクトを受け取るフレームアリーナは、フレーム全体を生かし続けることを強います。確保の場所はすべて寿命を明示し、デバッグビルドでは各確保にアリーナの印を付けて確かめてください。

---

## いつ使うか

- 1 フレームに小さな確保が多くあると計測でわかったら、すぐにフレームアリーナを使ってください。文字列、一時配列、クエリの結果などです。
- 発生と破棄が頻繁で、サイズが一定のもの（発射体、パーティクル、敵、ネットワークメッセージ）には、プールを使ってください。
- 寿命が本当に不明なデータには、汎用ヒープを残してください。アリーナが置き換えるのは、ほとんどの確保であって、すべてではありません。
- C#（Unity、または .NET の Godot）では、同じ考え方がオブジェクトのプール化として現れ、Unity ではネイティブコンテナの `Allocator.Temp` になります。そこでの利点は、確保が速くなることよりも、コレクターの停止が減ることです。GDScript は、ガベージを集める代わりに参照を数えるので、避けるべき停止はありません。生成のコストだけがあります。

## 出典

- David R. Hanson, *Fast allocation and deallocation of memory based on object lifetimes*, Software: Practice and Experience, 1990, [doi:10.1002/spe.4380200104](https://doi.org/10.1002/spe.4380200104)。
- Ryan Fleury, [Untangling Lifetimes: The Arena Allocator](https://www.rfleury.com/p/untangling-lifetimes-the-arena-allocator), 2022。
- Ginger Bill, [Memory Allocation Strategies](https://www.gingerbill.org/series/memory-allocation-strategies/), 2019。配置の境界を持つ、線形、スタック、プール、フリーリストのアロケータ。
- Christian Gyrling, [Parallelizing the Naughty Dog Engine Using Fibers](https://www.gdcvault.com/play/1022186/Parallelizing-the-Naughty-Dog-Engine), GDC 2015。
- Unity, [Allocator overview](https://docs.unity3d.com/Packages/com.unity.collections@2.5/manual/allocator-overview.html), Collections パッケージ。
