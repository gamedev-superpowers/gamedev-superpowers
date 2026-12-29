## 变笨的骷髅

一次改动合进了 ==Sea of Thieves==，结果只要有什么东西挡住视线，骷髅就会立刻把你忘掉。程序员提交前明明看过它们，只是那是在一张空旷的测试地图里，根本没东西可躲。测试人员也没看出异常。几周后，玩家发帖说骷髅好像没以前那么有攻击性了。到了这时，这个 bug 和它的源头之间已经隔着几千次提交。

Robert Masella 在 [Rare 的 GDC 2019 演讲](https://media.gdcvault.com/gdc2019/presentations/Masella_Robert_AutomatedTestingOf.pdf) 里讲了这个故事。人的第一反应通常是“以后测得更仔细点”，但这根本不可扩展：每次改动都得由记得旧手感的人在所有场景里重玩一遍。测试能替人记住。它搭出那个场景，跑真实的游戏，只检查那一件必须保持为真的事。

## 选能测出问题的最小测试

| 粒度 | 搭建什么 | 适合测什么 | Rare 的数据 |
| --- | --- | --- | --- |
| ==单元测试== | 一个函数或一个类 | 伤害汇总、背包规则、存档读写往返 | 约 0.1 s |
| Actor 测试 | 几个由测试手动 tick 的游戏对象 | 暗影骷髅在光照下切换状态 | 跑真实组件代码，但不需要地图 |
| ==集成测试== | 一张运行某个功能的小地图 | 走到舵轮前、操作它、船转向 | 典型约 20 s |

选之前先算一笔账。演讲里展示的 Sea of Thieves 测试套件有 5,290 个单元测试和 1,260 个集成测试。按上面的耗时算，单机跑完单元测试不到 9 分钟，跑完集成测试却要 7 小时。Rare 的目标是在一小时内验证完一次改动，测试变慢后开发者动辄排队半天。他们的解法是中间那一行：主流程在地图里测一次，各种失败路径和边界情况全用 Actor 测试。他们大约每 1 个集成测试配 12 个 Actor 测试。

## 一个小游戏和它的测试

下面是一个最精简的平台跳跃游戏，只保留跳跃、深坑和 ==土狼时间== 窗口，后面紧跟着它的测试。保存为 `jumptests.py` 并运行 `python jumptests.py`，只需要 Python 3.7 或更高版本，不依赖任何第三方库。

```python
"""一个小型平台跳跃游戏和它的测试。运行：python jumptests.py"""
from dataclasses import dataclass, field

DT = 1 / 60  # 固定步长：相同输入在任何机器上都跑出相同结果


@dataclass
class Tuning:
    run_speed: float = 6.0    # m/s
    jump_speed: float = 9.0   # m/s
    gravity: float = 30.0     # m/s^2
    coyote: float = 0.10      # 离开平台边缘后仍可起跳的秒数


@dataclass
class Game:
    """地面到 x = 4，接着是 2 m 宽的坑，x = 6 起又是地面。"""
    tune: Tuning = field(default_factory=Tuning)
    x: float = 0.0
    y: float = 0.0
    vy: float = 0.0
    frame: int = 0
    air_time: float = 0.0
    jumped: bool = False
    was_down: bool = False
    held: set = field(default_factory=set)

    def floor_here(self):
        return self.x < 4.0 or self.x >= 6.0

    @property
    def grounded(self):
        return self.y == 0.0 and self.floor_here()

    @property
    def dead(self):
        return self.y < -3.0

    def step(self):
        old_x, old_y = self.x, self.y
        if "right" in self.held:
            self.x += self.tune.run_speed * DT
        down = "jump" in self.held
        can_jump = not self.jumped and (self.grounded or self.air_time <= self.tune.coyote)
        if down and not self.was_down and can_jump:
            self.vy, self.jumped = self.tune.jump_speed, True
        self.was_down = down
        if not self.grounded or self.vy > 0:
            self.vy -= self.tune.gravity * DT
            self.y += self.vy * DT
        if self.floor_here() and old_y >= 0.0 >= self.y:
            self.y, self.vy, self.jumped = 0.0, 0.0, False
        elif self.floor_here() and self.y < 0.0:
            self.x = old_x  # 坑的远端墙壁
        self.air_time = 0.0 if self.grounded else self.air_time + DT
        self.frame += 1


# ---- 测试辅助函数 -------------------------------------------------------

def run_until(game, done, timeout=600):
    """一直步进直到 done(game) 为真。绝不等待固定时间。"""
    for _ in range(timeout):
        if done(game):
            return
        game.step()
    raise AssertionError(f"timed out: frame {game.frame}, x {game.x:.2f}, y {game.y:.2f}")


def run_frames(game, count):
    for _ in range(count):
        game.step()


def landed_or_dead(game):
    return game.dead or (game.grounded and game.x >= 6.0)


def jump_late(tune, late):
    """向右跑，离开边缘，晚 `late` 帧再按跳跃。"""
    game = Game(tune)
    game.held = {"right"}
    run_until(game, lambda g: not g.grounded)
    run_frames(game, late)
    game.held = {"right", "jump"}
    run_until(game, landed_or_dead)
    return game


# ---- 测试用例：每个都创建自己的游戏实例 --------------------------------

def test_jump_height_fits_the_level(tune):
    game, highest = Game(tune), 0.0
    game.held = {"jump"}
    game.step()
    while not game.grounded:
        highest = max(highest, game.y)
        game.step()
    # 关卡设计约定：可跳上的平台最高 1.2 m，挡路的墙至少 1.5 m
    assert 1.2 <= highest <= 1.5, f"jump reaches {highest:.2f} m"


def test_press_just_after_the_ledge_still_jumps(tune):
    game = jump_late(tune, late=4)
    assert not game.dead, f"fell at x {game.x:.2f}"


def test_press_long_after_the_ledge_falls(tune):
    game = jump_late(tune, late=12)
    assert game.dead, "jumped from thin air"


def test_same_inputs_same_run(tune):
    def trace():
        game, seen = Game(tune), []
        # 按帧号记录输入，不按时间
        script = {0: {"right"}, 36: {"right", "jump"}, 40: {"right"}}
        for frame in range(120):
            game.held = script.get(frame, game.held)
            game.step()
            seen.append((game.x, game.y, game.vy))
        return seen
    assert trace() == trace()


TESTS = [value for name, value in list(globals().items()) if name.startswith("test_")]


def run_all(tune):
    failures = []
    for test in TESTS:
        try:
            test(tune)
        except AssertionError as error:
            failures.append(f"  FAIL {test.__name__}: {error}")
    return failures


if __name__ == "__main__":
    import sys
    failures = run_all(Tuning())
    print(f"shipping values: {len(TESTS) - len(failures)}/{len(TESTS)} pass", *failures, sep="\n")
    # 故意破坏游戏：下面每项改动都必须被抓住
    for change in ({"coyote": 0.0}, {"coyote": 0.5}, {"jump_speed": 7.0}, {"jump_speed": 12.0}):
        caught = run_all(Tuning(**change))
        print(f"{change}:", *(caught or ["  NOT CAUGHT"]), sep="\n")
    sys.exit(1 if failures else 0)
```

运行输出如下：

```text
shipping values: 4/4 pass
{'coyote': 0.0}:
  FAIL test_press_just_after_the_ledge_still_jumps: fell at x 6.00
{'coyote': 0.5}:
  FAIL test_press_long_after_the_ledge_falls: jumped from thin air
{'jump_speed': 7.0}:
  FAIL test_jump_height_fits_the_level: jump reaches 0.76 m
{'jump_speed': 12.0}:
  FAIL test_jump_height_fits_the_level: jump reaches 2.30 m
```

输出的后半段是人们最常跳过的部分。一个从未失败过的测试，根本没证明过自己能抓到 bug。故意破坏规则，确认对应的测试变红并给出可定位的报错，再改回去。修 bug 时，先在旧代码上跑一遍新测试。

## 什么样的测试经得起改动

**断言结果，不断言过程。** “玩家活着站在对岸”在重写跳跃代码后依然成立，而“第 44 帧时 `air_time` 是 0.0667”不会。Rare 的演讲举过这个坑：一个测试转动船舵后在同一帧检查角度，重构后转向变成下一帧生效，结果舵轮明明好好的，测试却挂了。

**把设计数值写死在测试里。** `1.2 <= highest <= 1.5` 来自关卡建造时的约定。如果用 `jump_speed` 反算预期高度，那无论你填什么数它都会同意，什么也抓不到。

**等待以事件结束。** `run_until` 在条件满足时立刻停止，超过宽裕的上限才报超时。固定等待在慢机器上太短，在快机器上又白白浪费时间。[Riot 的 League of Legends 测试](https://www.riotgames.com/en/news/automated-testing-league-legends) 在早期因为 sleep 导致测试依赖硬件后，把测试库里所有的 sleep 全删了。

**固定时间、随机性和输入。** 固定步长、带种子的随机数生成器和按帧号记录的输入，能让失败稳定复现。[Retro City Rampage](https://www.gdcvault.com/play/1021826/Automated-Testing-and-Instant-Replays) 就是这么做的：录制的输入加上确定性引擎，让每次构建都能自己玩一遍自己。破坏确定性的坑可以看回放和确定性相关课程。

**每个测试建自己的世界。** 共享状态会把一个失败变成十个，还会让结果依赖执行顺序。留意静态变量、单例和留在磁盘上的存档文件。

## 在你的引擎里怎么落地

| 引擎 | 工具 | 无窗口运行 |
| --- | --- | --- |
| Unity | Test Framework: `[Test]`, `[UnityTest]`, `InputTestFixture` | `Unity.exe -runTests -batchmode -projectPath . -testPlatform PlayMode -testResults results.xml` |
| Unreal | Automation tests, latent commands, Functional Test actors | `UnrealEditor-Cmd.exe MyGame.uproject -ExecCmds="Automation RunTests MyGame; Quit" -unattended -nullrhi` |
| Godot | GUT, gdUnit4 或探针场景 | `godot --headless --path . -s addons/gut/gut_cmdln.gd -gdir=res://test -gexit` |

有三个坑各自能浪费一个下午：在 Unity 里，给测试命令加上 `-quit` 会在测试跑完前就把编辑器关掉；在 Godot 里，`Input.action_press` 会改变 `Input.is_action_pressed` 的返回值，但不会触发 `_input`，监听事件的代码要用 `Input.parse_input_event`；而在无渲染模式下（例如 `-nullrhi`），你测不了屏幕上实际画出来的东西。

插件的 `game-verify` 技能为各个引擎和网页游戏都准备了探针。网页游戏可以在开发构建里暴露状态和步进函数，用 Playwright 来驱动。

## 当测试随机失败

==不稳定测试（flaky test）== 在同一份代码上时过时挂。它比没有测试更糟，因为大家很快就会习惯“红了就重跑”，等到下次真出 bug 时也会被当成误报。

Rare 的构建系统会把失败的测试自动重试一次，再失败才把构建标红。反复出错的测试会被隔离（quarantine）：它照样运行，但不再阻塞任何人，同时通知作者；如果到期没人修，就直接删除。[Martin Fowler 的建议](https://martinfowler.com/articles/nonDeterminism.html) 还加上了一条：限制隔离区里最多能放多少个测试，免得那里变成测试覆盖率的坟场。

重试只是藏住不稳定测试，并没有修好它。去查固定等待、共享状态、系统时钟或没设种子的随机数。有时问题出在游戏本身：三十次里失败一次的竞态条件，上线后也会让三十分之一的玩家中招。

## 它的代价和边界

Rare 对代价谈得很坦诚。写测试和搭基础设施都要花时间；还在摸索“怎么才好玩”的原型阶段，测试反而会拖慢节奏，所以团队会在独立分支上不带测试做原型。而且测试套件看不出别扭的动画、发闷的音效，或者数值正确但手感无聊的跳跃——这些还得靠人。

他们报告的回报是：版本验证时间从 Kinect Sports Rivals 的 10 天降到了 Sea of Thieves 的一天半，全职测试团队从 50 人缩减到 17 人。那是两款不同的游戏，工作方式也变了，所以把它当成一家工作室的实测结果，而不是保证。

## 排查测试问题时的四个提问

1. 测试单独跑能过，全量跑就挂。前面哪个测试留下了残留状态？
2. 测试全绿，但真游戏里跳跃坏了。测试跳过了哪一环：输入映射、物理步进，还是真实关卡？
3. 调大超时后测试不再失败。它是真的慢，还是有时根本不会发生？
4. 改了一个数字就挂了三十个测试。这三十个里，究竟哪一个写的是设计承诺？
