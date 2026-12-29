## 为什么手动调重力永远收敛不了

恒定重力下的跳跃有两个物理参数：==起跳速度== v₀ 和==重力== g。但策划脑子里想的是另外两个数字：跳多高（按格算）以及多久到最高点（按秒算）。每个物理参数都会同时改变这两个设计指标：

- 最高高度为 h = v₀² / 2g。
- 到达最高点的时间为 tₐ = v₀ / g。

为了手感更“利落”把重力提高 30%，跳跃高度就会掉到原来的 77%。再调高起跳速度把高度补回来，到达顶点的时间又变长了。关卡里所有平台都是按旧高度搭的，于是团队一边追手感，一边把关卡全搞坏。Kyle Pittman 在 GDC 2016 的演讲“Building a Better Jump”里把公式反过来解，终结了这个死循环。

## 闭式解

把上面两个方程反解出物理参数：

```text
由 tₐ = v₀ / g 得：         v₀ = g · tₐ
代入 h = v₀²/2g 得：        h = g · tₐ² / 2
因此：                      g  = 2h / tₐ²
                           v₀ = 2h / tₐ
```

现在策划只需设定==跳跃高度== h 和==到达顶点时间== tₐ，其余交给代码推导。假设每格 24 像素，跳 3.5 格（84 px）且 0.36 s 到达顶点，结果如下：

| 数值 | 公式 | 结果 |
| --- | --- | --- |
| 重力 | 2h / tₐ² | 1296 px/s² |
| 起跳速度 | 2h / tₐ | 467 px/s |

这些正是本课演示顶部显示的数字。

### 用距离而不是时间来设计

关卡策划往往按鸿沟宽度而不是秒数来思考。如果角色以恒定水平速度 vₓ 奔跑，希望在水平移动距离 xₕ 后到达顶点，那么 tₐ = xₕ / vₓ，于是：

```text
g  = 2h · vₓ² / xₕ²
v₀ = 2h · vₓ / xₕ
```

Pittman 的演讲用的就是这种形式，它让策划可以直接说“跨 4 格时跳 3 格高”，从而得到在全速奔跑下刚好越过这道鸿沟的跳跃。

## 更快的下落：第二套重力

对称抛物线的上升和下落时间一样长，玩家会把漫长的下落感读作“发飘”。大多数现代平台跳跃游戏在速度朝下后会启用更强的==下落重力==：g_fall = m · g，其中 m 在 1.5 到 3 之间。

上升阶段不变，所以高度和到达顶点的时间依然成立。从高度 h 下落所需的时间为：

```text
h = (m·g) · t_fall² / 2   →   t_fall = tₐ / √m
```

当 m = 1.8 时，示例跳跃的下落时间为 0.36 / 1.342 = 0.268 s，平地完整跳跃耗时从 0.72 s 缩短到 0.628 s。落地速度按同样的系数 √m 提高，从 467 增加到 626 px/s——如果你打算按撞击速度做落地抖动，这一点值得提前知道。

水平覆盖距离也会变化：在 190 px/s 的奔跑速度下，平地跳跃跨越 190 × 0.628 ≈ 119 px，略小于 5 格。请按这个数字来定鸿沟宽度，而不是按对称抛物线。

## 可变高度：小跳

玩家期待轻点跳得低、长按跳得高。常见做法有两种：

1. **速度截断。** 在上升期间松开按键时，把向上的速度乘以一个系数 c（0.3 到 0.5），仅执行一次。剩余上升高度为 (c·v)² / 2g，因此在第一帧就松手时，最小跳跃高度约为 c² · h。当 c = 0.45 时，这是完整高度的 20%，在示例中为 17 px。
2. **松手时施加额外重力。** 在上升期间按键未按住时，使用更高的重力。Pittman 讲的就是这个版本；它的曲线更平滑，同样能提供最小高度。

速度截断每次跳跃只能执行一次：如果按键松开后每帧都截断，每次小跳都会在半空中卡住。额外重力则相反，它在上升期间按键未按住的每一步都生效。

Celeste 还加了一个巧思：在跳跃最高点附近按住按键时，重力减半，带来一点滞空感，让精准落点更容易（Maddy Thorson 在“Celeste & Forgiveness”中描述了这一点）。

## 积分器决定你的公式是否成立

公式假设时间是连续的，而游戏按离散时间片步进，两行更新代码的顺序会改变你实际跳到的高度。下面是一个可运行的实验（Node.js）：

```js
// 按高度和到达顶点时间调校跳跃（y 轴朝上）。运行：node jump.js
function jumpFrom(height, timeToApex) {
  return { gravity: (2 * height) / (timeToApex * timeToApex), launch: (2 * height) / timeToApex };
}

// 单个固定步；method: 'euler'（先位置）、'semi'（先速度）、'exact'（精确解）
function step(body, dt, J, method, fallMultiplier = 1) {
  const g = body.vy > 0 ? J.gravity : J.gravity * fallMultiplier;
  if (method === 'euler') { body.y += body.vy * dt; body.vy -= g * dt; }
  else if (method === 'semi') { body.vy -= g * dt; body.y += body.vy * dt; }
  else { body.y += body.vy * dt - 0.5 * g * dt * dt; body.vy -= g * dt; }
}

function measureApex(J, hz, method) {
  const dt = 1 / hz, body = { y: 0, vy: J.launch };
  let top = 0;
  for (;;) {
    step(body, dt, J, method);
    top = Math.max(top, body.y);
    if (body.vy < 0 && body.y < top) return top;
  }
}

const J = jumpFrom(84, 0.36); // 3.5 格（每格 24 px），360 ms 到达顶点
for (const method of ['euler', 'semi', 'exact'])
  console.log(method.padEnd(6), [30, 60, 144].map((hz) => `${hz} Hz: ${measureApex(J, hz, method).toFixed(2)} px`).join('   '));
```
```plain
把策划的两个愿望——跳多高、多久到顶——换算成重力和起跳速度，然后测试三种移动玩家的方法。

1. 目标是跳 84 像素高，0.36 秒到达顶点。两条简短公式直接算出重力和起跳速度。
2. 用三种方式分小步移动玩家：先改位置、先改速度，或者用匀加速落体的精确公式。
3. 分别在每秒 30、60 和 144 步下测量最高点。前两种方法每次高度都不一样，而精确解的误差从未超过 0.03 像素。
```

输出：

```text
euler  30 Hz: 91.89 px   60 Hz: 87.93 px   144 Hz: 85.62 px
semi   30 Hz: 76.34 px   60 Hz: 80.15 px   144 Hz: 82.38 px
exact  30 Hz: 83.97 px   60 Hz: 83.97 px   144 Hz: 84.00 px
```

这个误差同样有闭式解。使用==半隐式欧拉==（先更新速度，最常见的游戏积分器）时，经过 n 个大小为 dt 的步长，高度会比真实曲线低 g·dt·t/2。在顶点处即：

```text
error = g · dt · tₐ / 2 = h · dt / tₐ
```

因此相对误差是 dt / tₐ：对于 0.36 s 的上升过程，60 Hz 下偏低 4.6%，30 Hz 下偏低 9.3%。上面的实测值离 84 px 稍微近一点，是因为最高采样点刚好落在真实顶点之后一点点。显式欧拉（先更新位置）则会高出同样多的量。差 4 个像素，就足以让角色跳不上策划按公式搭好的平台。

两个修复方法，一起用：

1. **对恒定加速度做精确积分**：先 `y += v·dt − ½·g·dt²`，再 `v −= g·dt`。对于恒定重力，这完全没有误差；输出里剩下的 0.03 px 只是顶点落在两次采样之间。
2. **用固定频率步进物理**（参见固定时间步一课），让跳跃在每台机器上都一致。如果必须用欧拉，也可以针对离散积分器重新推导 g 和 v₀ 来补偿，但精确更新更简单。

## 失效模式检查表

| 症状 | 原因 | 解决方法 |
| --- | --- | --- |
| 30 fps 和 144 fps 下跳跃高度不同 | 可变时间步配合欧拉积分 | 固定时间步配合恒定加速度精确更新 |
| 策划调完“利落感”后平台全跳不上 | 重力和起跳速度分开手动调 | 暴露 h 和 tₐ，代码推导 g 和 v₀ |
| 小跳在半空中发飘 | 按键松开后每帧都在做速度截断 | 每次跳跃只截断一次 |
| 上升很快但跳跃依然发飘 | 下落用了同样的重力 | 下落重力倍率设为 1.5 到 3 |
| 加上下落重力后远跳跨度不对 | 鸿沟按对称抛物线算的 | 用 t_fall = tₐ / √m 重新计算跨度 |
| 土狼时间起跳高度不对 | 起跳时残留了向下的速度 | 起跳时直接设 vy = v₀，绝不叠加 |

## 参考来源

- Kyle Pittman, "Math for Game Programmers: Building a Better Jump", GDC 2016: https://www.gdcvault.com/play/1023148/Math-for-Game-Programmers-Building
- Maddy Thorson, "Celeste & Forgiveness", 2020: https://maddymakesgames.com/articles/celeste_and_forgiveness/index.html
- Mark Brown, Platformer Toolkit (playable jump tuning), 2022: https://gmtk.itch.io/platformer-toolkit
- Steve Swink, *Game Feel* (2008), case study of Super Mario Brothers' rising and falling gravity.
