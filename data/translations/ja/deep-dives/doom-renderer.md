## 階段は部分的な遮蔽物である

縞模様の段差に向かって歩いてみてください。蹴上げ（けあげ）、低い戸口の裏側、その両方の先にある壁が見えます。最初の壁で描画をやめるレンダラーは、部屋を失います。ただ描き続けるレンダラーは、部屋が階段を覆い隠してしまいます。

グリッド型のレイキャスターなら、各列で最初の不透明なタイルで止められます。DOOM は、それぞれの壁を複数の列にまたがって投影しました。列の範囲全体がわかっていれば、レンダラーは一つのテクセルにも触れずに、隠れた壁を捨てられます。現代のオクルージョンテストも同じ問いを立てます。近くにあるジオメトリが、そのオブジェクトが占めうる領域全体を覆っているか、という問いです。

**Seg limit** を 1 に設定してください。ツアーが止まります。右へクリックするたびに、投影された壁の断片、つまり ==セグ== が一つ増えます。赤い経路は、木の根から現在の部屋までをたどります。マップ上の対応する辺は、ビューの上にある赤いバーとして投影されます。セグに **hidden** と印が付くと、そのバーの下にあるすべての列は、それより前に封じられていたことになります。レンダラーはそのセグ全体を飛ばせます。画像の下にある緑の線に注目してください。列は、中身のある壁によって視界が封じられたときだけ緑になります。限度が 0 になると、順番に動くハイライトとともに完全なフレームが表示されます。

ここにあるマップ、テクスチャ、数値は、独自に作った教材用の例です。歴史的な設計は、[John Carmack のリリースノート](https://github.com/id-Software/DOOM)、[Hall と Romero の事後検証](https://www.gdcvault.com/play/1014627/ClassicGame-Postmortem)、そして [Fabien Sanglard の Game Engine Black Book: DOOM](https://fabiensanglard.net/gebbdoom/) に由来します。

## 描画の前に順序を決める

==セクター== は、床と天井の高さ、照明、表面の素材を与えます。セクターは不規則な形でも構いません。平面図を凸の断片に切り分けると、==サブセクター== が得られます。境界を共有する断片の向こう側には、別のセクターがあるかもしれません。その境界の両側の高さを比べれば、どこまで透けて見えるかがわかります。

なぜ切るのでしょうか。直線で区切られた片側から始まる光線は、もう一方の半分へ入る前に、自分の側の半分を通らなければなりません。その同じ線を越えて戻ることはできません。各半分の中でも同じ論理を繰り返せば、==二分空間分割== (BSP) の走査規則ができあがります。

ブラウザは、部屋の間にある水平または垂直の切れ目を見つけて木を作ります。ここの各部屋は、すでに凸です。古典的な DOOM は、あらかじめ作られたノードを使い、斜めの壁や分割された辺も扱えました。子の一方の境界ボックスが隠れているときに、遠い方の子を飛ばせる追加の検査については、[R_RenderBSPNode](https://raw.githubusercontent.com/id-Software/DOOM/master/linuxdoom-1.10/r_bsp.c) を参照してください。

## 一列を手で計算する

デモの 200 × 140 の画像、焦点距離 118 ピクセル、最初の床から 1.14 ユニット上にある目を使います。高さ h、前方の奥行き d の点は、下方向へ数えた次の行に投影されます。

```text
row = 70 + (1.14 - h) × 118 / d
```

最初の段から 4 ユニット離れて立ちます。開口部は高さ 0.22 から 2.40 まであります。その上端は 32.83、下端は 97.14 に投影されます。ピクセルは中心でサンプルされるので、開口部の中に中心がある行は 33 から 96 です。これを ==半開区間== [33, 97) として保存します。次の壁は、この窓を狭めることしかできません。

別の記録である ==solidsegs== は、封じられた列の水平な範囲を保持します。固い柱が列 [3, 6) を覆っているとします。その奥にある壁は [1, 10) に投影されます。先に柱を引くと、残る仕事は [1, 3) と [6, 10) だけです。壁は、開口部全体をふさぐ場合にだけリストへ追加します。別のパスと固い壁の経路については [r_bsp.c](https://raw.githubusercontent.com/id-Software/DOOM/master/linuxdoom-1.10/r_bsp.c) を、縦方向のクリッピングについては [r_segs.c](https://raw.githubusercontent.com/id-Software/DOOM/master/linuxdoom-1.10/r_segs.c) を参照してください。

## 可視性の実験を最後まで実行する

これを `window.py` として保存し、Python 3 で実行してください。投影された辺を入力として受け取るので、クリッピングを投影から切り離して確かめられます。区画は奥行き 3 と 6 にあります。目は奥行き 0 にあります。近くの柱がいくつかの列をふさぎ、段差が残りの列を狭め、最後に奥の壁が残った隙間を閉じます。アサーションは、描かれなかったピクセルと、偶然の上描きの両方を検出します。

```python
width, height = 12, 8
image = [["."] * width for _ in range(height)]
top, bottom = [0] * width, [height] * width
solid = []
planes = {}

def visit(node, eye):
    if isinstance(node, list):
        yield from node
        return
    split, left, right = node
    near, far = (left, right) if eye < split else (right, left)
    yield from visit(near, eye)
    yield from visit(far, eye)

def exposed(a, b):
    for left, right in solid:
        if left >= b:
            break
        if a < left:
            yield a, left
        a = max(a, right)
    if a < b:
        yield a, b

def seal(a, b):
    merged = []
    for left, right in sorted(solid + [(a, b)]):
        if merged and left <= merged[-1][1]:
            merged[-1] = merged[-1][0], max(right, merged[-1][1])
        else:
            merged.append((left, right))
    solid[:] = merged

def put(x, y, value):
    assert image[y][x] == "."
    image[y][x] = value

# Each edge supplies left, right, opening or None, and paint.
pillar = (3, 6, None, "#")
step = (0, width, (2, 6), "+")
back = (0, width, None, "B")
tree = (3, [pillar], (6, [step], [back]))

for a, b, opening, paint in visit(tree, 0):
    for first, stop in exposed(a, b):
        for x in range(first, stop):
            for y in range(top[x], bottom[x]):
                if paint == "+" and y in (0, height - 1):
                    plane = "c" if y == 0 else "f"
                    planes.setdefault((plane, y), set()).add(x)
                elif opening is None or not opening[0] <= y < opening[1]:
                    put(x, y, paint)
            if opening:
                top[x] = max(top[x], opening[0])
                bottom[x] = min(bottom[x], opening[1])
    if opening is None:
        seal(a, b)
    print(paint, solid)

for (paint, y), columns in planes.items():
    start = None
    for x in range(width + 1):
        if x in columns and start is None:
            start = x
        if x not in columns and start is not None:
            for u in range(start, x):
                put(u, y, paint)
            start = None

assert solid == [(0, width)]
assert all("." not in row for row in image)
assert "".join(image[3]) == "BBB###BBBBBB"
for row in image:
    print("".join(row))
```
```plain
12 × 8 文字という小さな画面で、DOOM が部屋をどう描くかを示します。

1. レベルを手前から奥へ順にたどります。
2. 固い壁は、その列の画面を埋めて封じます。その後ろにあるものは、そこには描けません。
3. 段差や窓のように開口部がある壁は、その列に隙間を残します。その後ろにあるものは、この隙間からだけ見えます。
4. 床と天井は、その場では描きません。見えている場所を覚えておき、最後に行ごとにまとめて埋めます。
5. 検査は、どの文字も二度描かれず、どの文字も空のまま残らないことを確かめます。
```

柱はどの行にも残ります。二行の plus 記号は、奥にある B のピクセルを囲みます。封じる条件を常に真にすると、奥の壁が消えます。これは、黒い戸口のバグを小さくしたものです。

## 露出した床を span にする

この練習では、天井の行と床の行に印を付けます。ブラウザは、各面の見えているピクセルすべてに印を付けます。==visplane== は、共通の表面の性質を持つ範囲をまとめます。この例では、高さと向きごとに別のマスクを使います。各向きには素材と照明の設定が一つしかないからです。元の [平面のコード](https://raw.githubusercontent.com/id-Software/DOOM/master/linuxdoom-1.10/r_plane.c) は、テクスチャと光でもまとめ、列の範囲が衝突すると別の記録を作ることもあります。

印の付いた行を左から右へ走査します。最初に覆われたピクセルで ==span== を始め、最初の隙間で終えます。隙間の後で、同じことを繰り返します。印の付いた最初と最後の位置だけを取ると、柱の上まで描いてしまいます。

レベルのカメラでは、先ほどの投影式を奥行きについて解くと、水平な面の行の全体で同じ答えが得られます。一回の割り算で、その行の奥行きが求まります。各ピクセルは、ワールド単位で奥行きを焦点距離で割った分だけ横へ動きます。地平線では分母が 0 になるので、デモは偶数の高さを使い、その両側のピクセル中心をサンプルします。

## 照明とテクスチャの参照を分ける

デモは、パターンのサンプルごとにパレットの番号を保存します。距離によって ==カラーマップ== が選ばれます。これは、その番号を陰影の付いた色へ変換する表です。距離による減光を切ってみてください。遠くの壁が明るくなっていく間も、パターンは変わりません。元の [照明の設定](https://raw.githubusercontent.com/id-Software/DOOM/master/linuxdoom-1.10/r_main.c) では、床と壁に別々の距離用の表と縮尺用の表を使っています。

区画を越えて振り返ってみてください。手前の子が変わり、見えている部屋は崩れず、段差がすべて描かれた画像は、途切れのない描画と一致するはずです。黒い細い線が現れたら、隣り合う辺が同じ投影された端点を同じように丸めているかを確かめてください。遠くの壁が段差を上描きしているなら、木を変える前に縦方向のクリッピングを調べてください。
