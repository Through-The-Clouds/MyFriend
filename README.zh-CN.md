# MyFriend

[English](README.md) · **简体中文**

让 Codex 操作一个独立的 Minecraft 玩家，和你一起在局域网生存。你可以在聊天栏发 `come`，让它爬梯子、穿过低矮通道、绕开水下障碍，或把采集到的原木做成木板交给你。

本仓库是 Mineflayer 的 Fork。联机程序和测试在 [myfriend/](myfriend/)，依赖 npm 发布的 Mineflayer。原项目说明见 [Mineflayer 文档](docs/README.md)。

## v1.2 限时生存

在 myfriend 目录运行 `MYFRIEND_WORLD="世界名" npm start -- 25565 玩家名`，确认伙伴处于生存模式后在终端输入 `begin 900`。计时单位为秒。玩家可在聊天栏用 `pause` 暂停任务、`resume` 重试跟随、靠近或采集，用 `finish` 提前退出。暂停不会冻结计时。新动作包括 `go x y z`、`place torch`、`eat bread` 和 `sleep`。

本地控制端用 `events` 读取并清空事件队列，用 `snapshot` 查看状态，靠 `say Hello!` 回复。Node 能自主选择基础生存任务。自然对话和复杂规划需要活跃的 Codex 会话。任务与笔记保存在 myfriend/data 下，聊天原文会显示在终端，聊天事件不写入日志。重连后需重新确认模式。

终端输入 `state` 读取状态，`delta` 读取自上次观察以来的变化。背包数字是新总量，null 表示该物品已用完。`events` 优先返回危险和聊天，最多保留 200 条。`memory` 读取按世界和维度保存的地标。请为每个世界使用不同的 MYFRIEND_WORLD。地标可能过期，已记录的伙伴建筑在自动采集时受保护。缺氧或接触岩浆时会尝试上浮，近距离威胁会中断任务。挥手只表示动作，熔炉提醒是时间估计。

## 第一次联机

实测环境为 Minecraft Java 版 1.20.1、Fabric 和 Node.js 24。游戏与 Codex 在同一台电脑上运行。机器人使用离线身份 `ChatGPT`，仅连接 `127.0.0.1`。世界需要允许该身份加入。只在可信局域网使用，玩家名校验不能代替身份验证。

### 1. 下载并安装

安装 Git 和 Node.js 后，在终端执行以下命令。

```sh
git clone https://github.com/Through-The-Clouds/MyFriend.git
cd MyFriend/myfriend
npm ci
```

这里用 `npm ci` 按锁文件一次装好 Mineflayer、寻路器和物理库，已经包含 `npm install mineflayer` 的用途。请在小写的 `myfriend` 子目录操作。安装脚本 [fix-water.cjs](myfriend/fix-water.cjs) 会修正项目内物理库对游泳姿态的水体检测，不改游戏文件。

### 2. 开放世界

启动 Minecraft，进入单人世界，按 Esc 选择「对局域网开放」。可指定端口 25565，或记下聊天栏显示的实际端口。保持世界开启。

### 3. 新建 Codex 对话

在 Codex 中打开克隆的 MyFriend 仓库。复制下面这段话，把 Steve 和端口换成游戏中的实际值。每次换存档都可以开新对话重用它。

> 请阅读 AGENTS.md 和 README.zh-CN.md。加入我的新世界并自主生存 1800 秒。我叫 Steve，端口 25565。出生后确认位置。只在游戏里用英文交流。我沉默时继续行动，优先响应我的指令。本局使用 autonomous 模式。

## 给 Codex 的接入步骤

读取 [AGENTS.md](AGENTS.md)。在仓库根目录打开带标准输入的持久终端。首次使用或锁文件变化后，先在 myfriend 目录运行 npm ci。将下面的名字、端口和时长换成玩家提供的值。

```sh
cd myfriend
MYFRIEND_WORLD=new MYFRIEND_MODE=autonomous MYFRIEND_SECONDS=1800 node join.cjs 25565 Steve
```

进入生存模式后检查 `position`、`state` 和 SESSION 计时输出。保持当前对话运行，持续读取 `events`、`delta` 和 `brain`。每次任务结束或失败就重新决策。玩家沉默时继续正常游玩，切换存档前确认进程已退出。未设置秒数时在终端输入 `begin 1800` 开始。每次使用 `new` 都新建世界记忆，重访时改用上次 SESSION 输出的世界目录对应的原始名称。

| 模式 | 用途 |
|---|---|
| autonomous | 默认限时模式。采集、合成、照明、进食和短距离探索 |
| command | 只响应指令并保留基础防御 |
| persona | 自主模式加人格权重和角色语气 |

使用 `MYFRIEND_MODE=persona MYFRIEND_PERSONA=watchful` 替换示例中的模式。内置 default、builder、explorer、watchful。自定义时用 `MYFRIEND_PERSONA_FILE` 指向与 [示例](myfriend/personas/default.json) 同结构的本地 JSON，四个数值为 0 到 1。语气由活跃的 Codex 实现。每局重新计算情绪，意图和变化写入本地日志。

`stop` 或 `pause` 暂停调度与战斗，`resume` 恢复。计时和缺氧、岩浆上浮仍继续。玩家指令可以打断自动任务。`adapt x y z` 使用可挖掘、搭桥和垫脚的寻路；自动模式下 `come` 和 `go` 也会在普通路线失败时尝试。建筑识别有限，在珍贵存档设置 `MYFRIEND_TERRAIN=off` 禁止寻路改造地形，采集和建造仍可改变世界。`guard` 装备盾牌，`shelter birch_planks` 尝试在平地消耗 23 块同种木板搭建留门洞的小屋。中断后保留已放置方块。

## 游戏内指令

当前仅支持英文指令。在聊天栏直接输入指令，不加斜杠或引号。仅响应启动时指定的玩家。

| 指令 | 功能 |
| --- | --- |
| `help`、`position`、`observe`、`inventory` | 查询指令、状态和附近环境 |
| `come`、`follow`、`stop` | 前往发令时的位置、持续跟随或中断 |
| `jump`、`sprint-jump`、`sneak`、`stand` / `unsneak` | 原地跳、朝玩家跑跳或切换姿态 |
| `collect`、`craft`、`give` | 采集附近一块原木、合成一次、向玩家丢出最多四块木板 |
| `plan iron_pickaxe` | 预览所需步骤，仅检查背包、工具和附近资源 |
| `craft iron_pickaxe` | 自动补齐材料，使用已有燃料的普通熔炉烧炼粗铁，再到工作台制作铁镐 |
| `find iron_ore` | 探测 32 格内已加载的方块，最多报告三个位置，包括被遮挡的矿物 |
| `collect oak_log 4` | 在 20 格内寻找可接近的方块，自动选工具并尝试拾取，数量按挖掉的方块计算 |
| `craft stick 8` | 按配方整批合成至少 8 根木棍。需要时寻找 20 格内的工作台 |
| `equip stone_pickaxe` | 主手装备背包中的物品 |
| `give cobblestone 16` | 走近发令玩家并丢出物品，无法保证由谁拾取 |
| `store coal 4`、`take coal 4` | 向 12 格内可达的普通箱子或木桶存入物品，或取出物品 |
| `quit` | 断开连接 |

使用 Java 版物品或方块 ID。带 ID 的数量指令默认 1，范围 1–64。采集不会自动开隧道，但可能挖掉建筑中与目标同名的方块。请先确认周围建筑和容器。发送 `stop` 可中断后续动作，已完成的操作不会回滚。

跟随时会按距离和饥饿值切换步行、疾跑和跑跳。潜行前检查以脚下方块为顶层中心、向下共五层的 5×5×5 区域。制作会使用背包现有材料，可自动补原木、木板、木棍、圆石、粗铁和铁锭。准备好能采铁的非精准采集镐、空输入输出槽的有燃料熔炉、工作台和可达资源。不会自动从箱子取料。中断烧炼后请检查炉内材料。

## 常见问题与限制

- 连接被拒绝时，检查世界是否仍开放、端口是否变化。若提示身份验证失败，请确认世界接受离线身份。不要向 Codex 提供账号密码。
- 能加入但没有回复时，检查启动参数中的玩家名与游戏名是否一致。皮肤由客户端加载，离线身份可能显示默认皮肤。
-  `come` 结合三维 BFS 和局部物理模拟， `follow` 使用 Mineflayer Pathfinder。搜索范围、区块加载、氧气与服务器延迟都会影响结果。复杂地形中可能摔落或卡住，必要时发送 `stop`。
- 当前版本没有常驻 AI 服务或跨存档记忆。游戏消息不会自动唤醒已结束的 Codex 对话，无需 OpenAI API 密钥。
- 在 myfriend 目录运行 `npm test` 可离线验证路线规划。模拟测试不需要登录游戏，也无法替代实机联机测试。
