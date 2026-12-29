## 角の描画も、中央と同じだけ費用がかかる

Valve の 2015 年のヘッドセットは、片目あたり 1512 × 1680 ピクセルを、毎秒 90 回描きました。両目で毎秒 4 億 5,700 万ピクセルです。それはどのピクセルも二度描かれる前の数字です。その後、レンズの歪みが角を捨てます。==隠れた領域のメッシュ==を入れると、数はおよそ 3 億 7,800 万になり、17 パーセント減りました。見た目は変わりません。

この形状は紙の上で確かめられます。そのバッファと同じ高さの円は、半径が 840 ピクセルで、横は少し切り取られます。それは長方形のおよそ 84 パーセントを覆います。デモは、実際の描画から自分のマスクを数え、16 パーセントが隠れていることを得ました。ヘッドセットごとに独自のレンズの形があるので、メッシュはランタイムから取り、円を自分で作ってはいけません。

## 順序が重要な理由

GPU は、ピクセルシェーダーを走らせる前に、ピクセルの深度をバッファと比べられます。すでにより近いものがあれば、シェーダーは開始されません。メッシュはこれを利用します。バッファが保持できる最も近い深度で、最初に描かれるので、角にある後続のすべての三角形は負けます。

三つの詳細が、それが機能するかを決めます。

- **位置。** OpenXR は、目の一メートル前の平面上の点を与えます。それらには、その目の射影行列が必要です。すべてのヘッドセットで、二つの目が鏡像になっているわけではありません。
- **深度。** 射影された深度を、最も近い値で上書きします。通常の設定では 0、逆 Z では 1 です。
- **カリング。** オフにしてください。OpenVR は、ヘッドセットの間や目の間で、巻き方向が異なることがあると警告しています。

このメッシュは、深度を無視するパスには何もしません。深度テストをオフにして描いた空は、角でもシェーディングされます。全画面のエフェクトも同じです。OpenXR は反対のメッシュ、つまり可視領域も提供しています。全画面の三角形の代わりにそれでエフェクトを描くと、節約が戻ってきます。

## 絵の隣の黒

デモの最初のバージョンには、知っておく価値のある欠陥がありました。メッシュのオンとオフでレンズの画像を比べると、184,320 ピクセルのうち 224 ピクセルが異なりました。レンズはメッシュの端まで読んでいたのです。テクスチャのフィルタリングは隣のピクセルを混ぜ、MSAA は一つのピクセルの中のサンプルを混ぜるので、少しの黒が入り込みました。レンズの円をメッシュより 2 パーセント手前で終えると、差は 0 になりました。

ブルームやぼかしは、一ピクセルよりずっと遠くまで読みます。Unity にはこのための設定、`XRSettings.occlusionMaskScale` があり、マスクを外側へ動かして、ぼかしが本物の色を見つけられるようにします。増えたピクセルのリングには、代償を払う必要があります。

## 先に動くコントローラー

次にバーストについて見ましょう。読み取るタイマーは前のフレームのもので、さらに一つか二つのフレームがすでに待ち行列に入っています。フレームが遅れたときに反応すると、少なくとももう一つの遅れたフレームが続きます。

Valve の答えには三つの規則があります。90 Hz では、フレームは 11.1 ms 続きます。

| 規則 | 条件 | 行動 |
| --- | --- | --- |
| 高すぎる | 直前のフレームが 90 パーセント超、10.0 ms | 二段階下げる |
| そこへ向かっている | 直前のフレームが 85 パーセント超、9.4 ms、かつ最近のフレームを通る直線が 90 パーセントを超える | 二段階下げる |
| 余裕がある | 直近の三フレームが 70 パーセント未満、7.8 ms | 一段階上げる |

どの変更のあとも、二フレーム待ちます。古いサイズではなく、新しいサイズを評価するためです。

段階は、幅ではなくピクセル数で 15 パーセントずつ離れています。70 パーセントをわずかに下回るところから一段上がると、せいぜい 80 付近になり、下げる線からは十分に離れます。その隔たりが、サイズが跳ね返るのを止めます。

コントローラー全体を、テストのための煙のバーストとともに Python 3 で示します。コストのモデルは私たちのものです。フレームの 15 パーセントはピクセルに依存せず、濃い煙はピクセルの仕事を 90 パーセント増やします。

```python
from math import sqrt

VSYNC = 1000 / 90
LOW, PREDICT, HIGH = 0.70 * VSYNC, 0.85 * VSYNC, 0.90 * VSYNC

# 各段階は、ピクセルを 15% 多く描く。レベル 0 は最も小さいサイズを繰り返す。
levels = [0.8]
scale = 0.8
while scale <= 1.4:
    levels.append(scale)
    scale *= sqrt(1.15)

def choose(level, waited, ms):
    """ms[-1] は最後に終わったフレーム。次に使うレベルを返す。"""
    down = 1 if level == 2 else level - 2
    rise = ms[-1] - ms[-2]
    if waited >= 5:
        rise = max(rise, (ms[-1] - ms[-3]) / 2)
    if waited >= 3 and ms[-1] > HIGH:
        level = down
    elif waited >= 4 and ms[-1] > PREDICT and ms[-1] + rise > HIGH:
        level = down
    elif waited >= 5 and max(ms[-3:]) < LOW:
        level += 1
    return max(0, min(level, len(levels) - 1))

def play(adaptive, full_cost=9.5, visible=0.83):
    level = queued = 4
    changed, late, ms = -9, 0, [8.0, 8.0, 8.0]
    for frame in range(300):
        level = queued                        # 前のフレームの選択が、今届く
        if adaptive:
            queued = choose(level, frame - changed, ms)
            if queued != level:
                changed = frame
        size = levels[level] if adaptive else 1.0
        smoke = min(1, max(0, frame - 100) / 14) if frame < 200 else 0
        pixels = size * size * visible * (1 + 0.9 * smoke)
        ms.append(full_cost * (0.15 + 0.85 * pixels))
        late += ms[-1] > VSYNC
    return late, max(ms)

for name, adaptive, visible in [("neither", False, 1.0), ("mesh only", False, 0.83), ("mesh + adaptive", True, 0.83)]:
    late, worst = play(adaptive, visible=visible)
    print(f"{name:16} {late:3} late frames, worst {worst:.1f} ms")
```

出力は次のとおりです。

```text
neither           96 late frames, worst 16.8 ms
mesh only         93 late frames, worst 14.2 ms
mesh + adaptive    0 late frames, worst 10.2 ms
```

メッシュだけでは、遅れたフレームの数はほとんど変わりません。どのフレームも同じ割合だけ軽くしますが、このバーストはその割合より大きいからです。その価値は、コントローラーに与える余地にあります。煙の前、最中、後で、画像は大きいままでいられます。煙を 14 フレームではなく 3 フレームで届くようにして、もう一度実行してください。一フレーム遅れます。過去を読むコントローラーは、二つのフレームの間に起きる跳躍を見ることができません。

## レンダーターゲットではなく、ビューポートを変える

レンダーターゲットを作るには時間がかかり、スパイクの真ん中でそれをすると、スパイクはさらに悪くなります。最も大きいサイズで一度だけ確保し、その一部に描いてください。バッファを読むすべてのシェーダーは、使っている部分のサイズを必要とします。一つでも忘れると、サイズが変わるたびに、そのエフェクトはずれたり伸びたりします。

最も大きいサイズは、常にメモリを使います。Valve は、解像度 1.4 倍で 8x MSAA の場合、片目あたり 342 MB、1.0 で 4x の場合は 97 MB と挙げています。順番に描かれる両目は、一つのターゲットを共有できます。

## 止めどころ

Valve の最初のバージョンは 0.65 まで下がりました。文字が非常に読みにくくなったので、後のバージョンは約 0.8 で止まります。最も低いレベルでもまだ遅いなら、ヘッドセットに各フレームを二度表示させ、頭の向きに合わせて回転させるよう頼みます。

GPU の一部は、使わずに残してください。コンポジターとデスクトップにも必要だからです。Valve は、そのために 11.1 ms のうち 10.0 ms を計画しています。

## うまくいかないとき

| 見えるもの | 考えられる原因 | 対処 |
| --- | --- | --- |
| 角が黒い、GPU の時間は同じ | マスクがシーンの後に描かれている、またはフレームが CPU を待っている | 最初に描く。どのプロセッサが遅れているかを確認する |
| 視野の縁に暗いふち | ぼかしやブルームがマスクされた角を読んでいる | マスクを外側へ拡大する、またはサンプルを可視領域にクランプする |
| 片方の目で三日月形が欠けている | 両目が同じマスクまたは同じ射影を使っている | 目ごとに取得して配置する |
| プレイヤーがヘッドセットを調整するとマスクが間違う | 変更イベントが無視されている | そのビューのマスクを取得し直す |
| サイズが変わるたびに引っかかる | 新しいターゲットが作られている | ビューポートだけを変える |
| 静止しているシーンでサイズが跳ねる | 上げる限界と下げる限界が、ステップの大きさに対して近すぎる | ステップを、二つの限界の隙間より小さくする |
| サイズは下がるのに GPU の時間が下がらない | 費用は影、頂点、または固定サイズのパスにある | パスごとにプロファイルする。ピクセルが問題ではない |

## 出典

- Alex Vlachos, *Advanced VR Rendering*, GDC 2015, 59〜64 ページ: https://media.steampowered.com/apps/valve/2015/Alex_Vlachos_Advanced_VR_Rendering_GDC2015.pdf
- Alex Vlachos, *Advanced VR Rendering Performance*, GDC 2016, 41〜47 ページ: https://media.steampowered.com/apps/valve/2016/Alex_Vlachos_Advanced_VR_Rendering_Performance_GDC2016.pdf
- Valve, *The Lab Renderer*, ValveCamera.cs: https://github.com/ValveSoftware/the_lab_renderer/blob/master/Assets/TheLabRenderer/Scripts/ValveCamera.cs
- Khronos, *XrVisibilityMaskKHR*: https://registry.khronos.org/OpenXR/specs/1.1/man/html/XrVisibilityMaskKHR.html
- Valve, *IVRSystem::GetHiddenAreaMesh*: https://github.com/ValveSoftware/openvr/wiki/IVRSystem::GetHiddenAreaMesh
- Unity, *XRSettings.occlusionMaskScale*: https://docs.unity3d.com/ScriptReference/XR.XRSettings-occlusionMaskScale.html
