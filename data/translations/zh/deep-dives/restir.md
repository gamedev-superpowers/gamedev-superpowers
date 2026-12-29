## 柱子后面的一块亮招牌

在人行道的某一点上，四盏灯本该分别贡献 1、2、5 和 12 单位的光。一根柱子挡住了 5 单位的那盏灯，所以正确答案是 15。向每盏灯各发一条阴影光线（一共四条）就能算出来。但假设你只负担得起一条。

随机挑一盏灯，检查它是否可见，再把它的贡献乘以 4。可能得到的结果是 4、8、0 和 48，它们的平均值正好是 15。所以这个方法在平均意义上是对的。但相邻两个像素的结果仍可能相差 12 倍，即便它们挑中的灯都是可见的。

估算一盏灯在没有阴影时有多亮，开销很小，而且能帮你决定把光线往哪儿发。不过你必须为这个选择做校正：如果你更常挑中那块亮招牌，却还是乘以 4，人行道就会亮过头。

## 不存列表也能选出一个候选

把无阴影时的估算亮度叫做 ==目标（target）==。你抽到的每盏灯都是一个候选，它的权重等于它的目标除以抽中它的概率。当四盏灯被抽中的概率相等时，它们的权重分别是 4、8、20 和 48。==蓄水池（reservoir）== 只保存三样东西：当前的胜出者、所有权重之和，以及候选数量 M。

假设你先抽到 12 单位的招牌，再抽到 2 单位的灯。招牌赢得第一次抽选；2 单位的灯以 8 / 56 的概率替换它。接着你抽到 5 单位的灯，它以 20 / 76 的概率替换当前胜出者（不管是谁）。招牌在两次抽选中存活下来的概率是 (48 / 56) × (56 / 76)，正好等于 48 / 76。之前的抽选记录可以直接忘掉。

在这份列表里，每个候选按自身权重成比例地胜出。要把胜出者变成光照估计值，把它的实际贡献（包含阴影）乘以 ==归一化因子（normalization）== W：

```text
W = sum of weights / (M × target of winner)
estimate = W × visible contribution of winner
```

胜出者的实际贡献要么是 0，要么等于它的目标。经过这三次抽选后，结果要么是 0，要么是 76 / 3（约 25.3，明显高于 15）。单次短列表的噪点很大，关键在于对许多独立列表取平均时，结果会收敛到 15。

## 复用上一帧的胜出者

上一帧的蓄水池可能代表了 4 次抽选。4 次新的抽选加上那个旧胜出者，一共代表 8 次。旧胜出者以“当前光照下的目标 × 旧的 W × 旧的 M”作为权重加入新抽选。如果光照没变，这正好还原出旧的权重之和。

你可以用 Python 3 试试。下面这段程序在一组灯光下填满旧蓄水池，在另一组灯光下着色，对比平均值和精确答案，每次估计只花一次可见性测试。每次试验都从独立的旧历史开始，这样打印出来的离散度更容易解读。

```python
from random import Random
from statistics import fmean, pstdev

rng = Random(2020)
old = (12, 2, 5, 1)
now = (1, 2, 5, 12)
visible = (1, 1, 0, 1)

def select(target, fresh, history=None):
    winner, total, count = None, 0.0, 0

    def offer(light, weight, represented):
        nonlocal winner, total, count
        count += represented
        total += weight
        if rng.random() * total < weight:
            winner = light

    for _ in range(fresh):
        light = rng.randrange(len(target))
        offer(light, target[light] * len(target), 1)
    if history is not None:
        light, W, M = history
        offer(light, target[light] * W * M, M)

    # 这里每盏灯的目标都为正。
    return winner, total / (count * target[winner]), count

def estimate(fresh, reuse):
    previous = select(old, 4) if reuse else None
    light, W, M = select(now, fresh, previous)
    assert M == fresh + (4 if reuse else 0)
    return now[light] * visible[light] * W

exact = sum(a * b for a, b in zip(now, visible))
for fresh, reuse in [(1, False), (4, False), (4, True)]:
    samples = [estimate(fresh, reuse) for _ in range(50000)]
    mean, sigma = fmean(samples), pstdev(samples)
    print(fresh, reuse, round(mean, 2), round(sigma, 2))
    assert abs(mean - exact) < 5 * sigma / len(samples)**0.5
```
```plain
从许多灯里随机挑一盏，更偏向亮的灯，同时复用上一帧的选择。

1. 依次看几盏随机抽到的灯。每一盏都有机会替换当前选择，越亮的灯机会越大。所以只需要记住一盏灯。
2. 上一帧的选择作为又一个候选加入，它的分量相当于它所代表的所有灯的总和。
3. 到最后才检查选中的这盏灯从这里能不能看见——这是最贵的一步。
4. 测试把这件事重复 50,000 次。每种情况的平均值都正确。在这个测试里，灯光相比上一帧变了，所以旧选择反而让单次结果更不稳定。
```

## 什么时候旧胜出者会增加噪点

每行打印的最后一个数字是单次估计的标准差。程序里的旧光照偏向了错误的灯：时不时地，旧蓄水池里存着那块原本很暗、现在却亮了 12 倍的招牌，它巨大的权重会让复用后的结果比不复用噪点更大。把 `old = now` 改回去再比一次就能看到区别。光照本身变了的时候，就算找对了上一帧的像素也帮不上忙。

从这段程序走向演示里的完整画面时，要检查三件事：

- 每盏灯都要有机会被选中。程序里，每盏有用的灯在两帧中的目标都为正。如果旧采样器根本不可能抽到一盏新出现的灯，上面那种简单合并就会给出错误结果。丢弃不适用的历史；把权重为 0 的抽选也计入次数，并在做除法前处理空蓄水池。
- 阴影要重新测。从当前表面向最终胜出者发射光线；如果直接复用上一帧的可见性，柱子会留下发亮的拖影。对于 RGB 光照，可以用一个标量亮度作为目标，最终着色时再保留全部三个通道。
- 样本之间会相互关联。连续帧共享胜出者，M 统计胜出者代表的候选数；经过多轮复用后，一次旧观测可能拥有极大权重。演示里把历史的 M 上限限制为新候选数的 8 倍。演示中的表面不移动，只展示了时间复用；相邻像素间的空间复用还需要检查表面是否相似，并做偏差（bias）校正。

Bitterli 等人在 [Spatiotemporal reservoir resampling for real-time ray tracing with dynamic direct lighting](https://research.nvidia.com/publication/2020-07_spatiotemporal-reservoir-resampling-real-time-ray-tracing-dynamic-direct) 中推导了这些公式，并对比了有偏和无偏变体。[RTXDI implementation](https://github.com/NVIDIA-RTX/RTXDI) 则把候选生成、复用和着色拆分成了独立阶段。
