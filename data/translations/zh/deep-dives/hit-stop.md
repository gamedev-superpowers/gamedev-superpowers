## 顿帧与 100 ms 预算

动作游戏里的挥剑非常快：刀刃在两三帧内就会穿过敌人。在 60 fps 下，这只有 33 到 50 ms，而两者接触的那一帧只持续 17 ms。==顿帧==（也叫 hit-lag 或 hit pause）会在接触瞬间让攻击者和目标定格，让玩家看清这次命中。Masahiro Sakurai 的游戏设计视频系列正是以此开篇。Jonasson 和 Purho 在他们的演讲“Juice It or Lose It”中也用了同样的技巧，让打砖块游戏里的球显得很有分量。

在定格期间，玩家的角色不会响应操作。因此每次定格都要消耗==延迟预算==，也就是玩家察觉到等待之前所能经过的时间。

### 100 ms 是怎么来的

Jakob Nielsen 将这个上限划在大约 0.1 s。在这个范围内，响应会让人觉得是即时的；超过这个时间，人就会注意到自己在等待。在加上任何顿帧之前，快节奏游戏就已经花掉了一部分时间：

| 阶段 | 60 fps 下的大致耗时（请实测你的项目） |
| --- | --- |
| 输入轮询与游戏更新 | 8 到 17 ms |
| 渲染与显示队列 | 17 到 33 ms |
| 显示器扫描输出与像素响应 | 5 到 15 ms |
| 以上总计，在游戏做出反应之前 | 30 到 65 ms |

顿帧会叠加在攻击者再次行动之前的等待时间上。如果上述阶段占了 50 ms，再加上 120 ms 的顿帧，那么即使按键时机准确，下一次攻击也至少要在命中后 170 ms 才会开始。这就是为什么顿帧必须很短，而且轻击的顿帧要比重击更短：

| 攻击类型 | 顿帧时长 | 60 fps 下的帧数 |
| --- | --- | --- |
| 轻刺、连击 | 0 到 50 ms | 0 到 3 |
| 普通攻击 | 60 到 80 ms | 4 到 5 |
| 重击或终结技 | 100 到 120 ms | 6 到 7 |
| 弹反或击倒瞬间 | 最多 200 ms，仅一次 | 12 |

较长的顿帧只留给玩家本来就不需要立刻操作的时刻，比如战斗结束。

### 规则 1：只冻结交战双方

大家最先想到的做法往往是把全局时间缩放（time scale）设为零。但这样一来，所有使用缩放时间的东西都会停住：本该结束顿帧的计时器、输入缓冲、镜头抖动、粒子和界面全都会卡死。正确的做法是给每个角色单独设一个==局部暂停==，让所有只负责表现的效果继续按真实时间运行：

- 冻结：攻击者和目标的动画、移动和攻击计时器。
- 继续运行：输入、粒子、音效、镜头抖动、界面，以及（如果你愿意）其他角色。
- 仅在目标身上运行：一两个像素的微颤，这样没人会把顿帧误以为是游戏卡顿。

### 规则 2：取最长的顿帧，并设上限

霰弹枪在一帧内命中八颗弹丸，绝不应该顿帧八次。合并顿帧时要用 `max(current, new)`，永远不要把它们相加，同时设置一个上限。这样，多段命中或大范围攻击的手感就会和它最重的那一下保持一致，游戏也不会卡死。

### 规则 3：已缓存的按键在顿帧期间不能过期

玩家在命中后、顿帧期间按下下一次攻击，会期待这一下能接出来。如果输入缓冲按真实时间计时，120 ms 的顿帧就会吃掉 150 ms 缓冲的大部分，等第一下攻击结束时，按键记录早就消失了。应该让输入缓冲按角色自己的时钟计时——这个时钟在顿帧期间会暂停；或者把缓冲时长加上顿帧的长度。

### 包含全部三条规则的脚本

这段 Node.js 脚本实现了全部三条规则，并演示了输入缓冲按真实时间计时会出什么问题：

```js
// 将顿帧作为每个角色的局部暂停。运行：node hitstop.js
const STEP = 1 / 60;
const MAX_PAUSE = 0.12;          // 单次顿帧的预算上限（秒）
const BUFFER = 0.15;             // 按键被记住的时间
const ATTACK = 0.20;             // 角色自身时钟上的攻击时长

function fighter(bufferClock) {
  return { bufferClock, pause: 0, t: 0, attackT: -1, buffered: null, bufferAge: 0, shake: 0, log: [] };
}

// 强度 0..1 -> 50..120 ms；重叠命中保留最长的暂停，绝不相加
function applyHitStop(f, strength) {
  f.pause = Math.min(MAX_PAUSE, Math.max(f.pause, 0.05 + 0.07 * strength));
  f.shake = Math.max(f.shake, 2 + 4 * strength);   // 抖动像素数，按真实时间绘制
}

function update(f, realDt, pressed) {
  if (pressed) { f.buffered = pressed; f.bufferAge = 0; }   // 每帧都读取输入
  f.shake = Math.max(0, f.shake - realDt * 40);           // 表现效果永不暂停
  const frozen = f.pause > 0;
  if (f.buffered && (f.bufferClock === 'real' || !frozen) && (f.bufferAge += realDt) > BUFFER) f.buffered = null;
  if (frozen) { f.pause = Math.max(0, f.pause - realDt); return; }
  f.t += realDt;                                          // 角色的局部时钟
  if (f.attackT >= 0 && (f.attackT += realDt) > ATTACK) f.attackT = -1;
  if (f.attackT < 0 && f.buffered) { f.log.push(`${f.buffered} at ${Math.round(f.t * 1000)} ms`); f.attackT = 0; f.buffered = null; }
}

// 第 8 帧命中重击；玩家在顿帧开始两帧后按下下一次攻击
for (const clock of ['real', 'local']) {
  const hero = fighter(clock);
  update(hero, STEP, 'slash1');
  for (let i = 0; i < 40; i++) {
    if (i === 8) applyHitStop(hero, 1);
    update(hero, STEP, i === 10 ? 'slash2' : null);
  }
  console.log(`buffer on ${clock} time: ${hero.log.join(', ')}`);
}

// 霰弹枪在一帧内命中 8 颗弹丸
const target = fighter('local');
for (let k = 0; k < 8; k++) applyHitStop(target, 0.3);
console.log(`8 pellets: pause ${Math.round(target.pause * 1000)} ms (summing would give ${Math.round(8 * (0.05 + 0.07 * 0.3) * 1000)} ms)`);
```
```plain
在攻击命中时让角色短暂定格，让这一击显得更有分量，而其他一切照常运行。

1. 命中后会按强度设置 50 到 120 ms 的暂停。如果多次命中同时发生，只取最长的那一次，绝不相加。
2. 暂停期间，这个角色的时钟停住，但抖动继续运行。
3. 暂停期间依然读取按键，并保留 150 ms。
4. 测试把同样的两次按键跑了两遍。如果按键记忆在暂停期间耗尽，第二次攻击就会丢失；如果记忆跟着角色一起暂停，攻击就会顺利打出来。
```

输出：

```text
buffer on real time: slash1 at 17 ms
buffer on local time: slash1 at 17 ms, slash2 at 233 ms
8 pellets: pause 71 ms (summing would give 568 ms)
```

当缓冲按真实时间计时时，第二次挥砍丢了。玩家按准了时机，游戏却忽略了，这会让人觉得操作坏了。而当缓冲按角色自己的时钟计时时，它在第一下攻击结束后的第一帧就打了出来。霰弹枪的 8 颗弹丸只顿帧了 71 ms，如果相加的话就会超过半秒。

### 什么时候顿帧会起反作用，还有哪些方式能表现打击感

顿帧只是表现打击感的手段之一，并不是所有近战游戏都适合用它：

- 由动量和物理驱动的战斗，比如方向性挥砍、骑战或兵器互相角力。玩家会全程盯着武器的挥动轨迹，中途停顿会让距离难以判断，感觉像网络卡顿。
- 对抗大群敌人的快节奏战斗，大范围挥砍每隔几帧就会碰到敌人，频繁顿帧会把移动节奏切得支离破碎。
- 竞技类联机游戏，当网络延迟导致顿帧对一方弹反或闪避时机的影响大于另一方时。
- VR 游戏。游戏没法冻住玩家的真手，武器就会和手脱节。

还有四种手段可以在不夺走控制权的前提下让攻击显得有分量，优先考虑它们：

1. 攻击者的动作。清晰的前摇、迅猛的挥动以及无法取消的后摇，在接触发生前就能传达出重量感（`attack-phases-and-cancel-windows`，`timing-and-spacing`）。
2. 目标的受击反应。畏缩、踉跄或顺着攻击方向的击退，能表明力量确实传递到了身体上（`physical-hit-reactions`）。
3. 音效。用清脆的撞击声叠加低沉的闷响，每次命中稍微变化一下音高，并短暂压低背景音（`sound-variation`，`audio-ducking`）。
4. 带有方向感的特效，比如火花、武器拖尾、目标身上的短暂闪白，或轻微的镜头踢动（`juice-and-feedback-layers`）。

### 联机游戏

在联机游戏中，攻击者和目标可能在不同机器上模拟。如果只有一边暂停了模拟，每次命中都会让双方错开一个顿帧的长度。有两种解决办法：要么把顿帧做成双方完全一致的模拟逻辑（这在带回滚的格斗游戏中很常见）；要么只冻结表现层——也就是动画和抖动——模拟继续推进，动画之后再追上去。

### 常见问题

| 症状 | 原因 | 解决方法 |
| --- | --- | --- |
| 命中后游戏直接锁死 | 顿帧计时器用了缩放时间，而缩放时间为零 | 按真实时间、分角色计算顿帧 |
| 镜头抖动到一半就停了 | 抖动用了缩放时间 | 特效改用未缩放时间 |
| 连招按键莫名消失 | 输入缓冲在顿帧期间过期了 | 让缓冲按角色自身的时钟计时 |
| 多段命中攻击把游戏卡住 | 多次顿帧被累加了 | 用 `max(current, new)` 并设上限 |
| 重叠的每一帧都在重新触发顿帧 | 触发条件是“处于重叠”而不是“新接触” | 每个命中 ID 只触发一次 |
| 轻击和重击手感一样 | 所有顿帧时长相同 | 按重量在 50 到 120 ms 之间缩放 |
| 联机时两台机器不同步 | 只有一边暂停了模拟 | 双方运行相同顿帧，或只冻结表现层 |

### 参考来源

- Masahiro Sakurai, [Stop for Big Moments!](https://www.youtube.com/watch?v=OdVkEOzdCPw) and [Eight Hit Stop Techniques](https://www.youtube.com/watch?v=tycbMSjDDLg)
- Martin Jonasson and Petri Purho, "Juice It or Lose It", GDC Europe 2012: https://www.gdcvault.com/play/1016487/Juice-It-or-Lose
- Jakob Nielsen, "Response Time Limits", 1993: https://www.nngroup.com/articles/response-times-3-important-limits/
- Mark Brown, "Secrets of Game Feel and Juice", 2015: https://www.youtube.com/watch?v=216_5nu4aVQ
