# MyFriend

[English](README.md) · **简体中文**

让 Codex 操作一个独立的 Minecraft 玩家，和你一起在局域网生存。你可以在聊天栏发 `come`，让它爬梯子、穿过低矮通道、绕开水下障碍，或把采集到的原木做成木板交给你。

本仓库是 Mineflayer 的 Fork。联机程序和测试在 [myfriend/](myfriend/)，依赖 npm 发布的 Mineflayer。原项目说明见 [Mineflayer 文档](docs/README.md)。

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

> 请阅读仓库根目录的 README.zh-CN.md，按照「给 Codex 的接入步骤」加入我的世界。我的游戏名是 Steve，局域网端口是 25565。确认出生后告诉我你的位置，等待我的游戏内指令。这是一个新存档，不沿用旧世界的坐标和任务。

### 4. 确认联机

看到 ChatGPT 加入后，在游戏聊天栏发送 `position`，再走到几格外发送 `come`。结束前发送 `quit`，再关闭世界。新对话不会自动接管旧进程，避免同时启动两个同名角色。

## 给 Codex 的接入步骤

1. 确认玩家提供了大小写准确的游戏名和端口。在仓库根目录进入 `myfriend`。检查是否已有机器人进程。首次运行或锁文件变化后执行 `npm ci`。
2. 用支持持续运行和标准输入的终端启动以下命令。用本次对话给出的值替换示例参数。若已在子目录，跳过 cd。

   ```sh
   cd myfriend
   node join.cjs 25565 Steve
   ```

3. 保留终端会话。看到上线提示后，通过同一进程的标准输入发送一行 `position`，根据实际返回的坐标、生命值和距离报告状态。只有进程启动、没有收到游戏状态时，不要宣称已加入。
4. 游戏内指令由本地程序处理。Codex 可通过同一终端发送 `observe`、`inventory`、`preview`、`water-route` 读取当前世界信息。切换世界前先发送 `quit`，确认进程退出。不要在目标不明确时自行采集或丢弃物品。

## 游戏内指令

当前仅支持英文指令。在聊天栏直接输入指令，不加斜杠或引号。仅响应启动时指定的玩家。

| 指令 | 功能 |
| --- | --- |
| `help`、`position`、`observe`、`inventory` | 查询指令、状态和附近环境 |
| `come`、`follow`、`stop` | 前往发令时的位置、持续跟随或中断 |
| `jump`、`sprint-jump`、`sneak`、`stand` / `unsneak` | 原地跳、朝玩家跑跳或切换姿态 |
| `collect`、`craft`、`give` | 采集附近一块原木、合成一次、向玩家丢出最多四块木板 |
| `quit` | 断开连接 |

## 常见问题与限制

- 连接被拒绝时，检查世界是否仍开放、端口是否变化。若提示身份验证失败，请确认世界接受离线身份。不要向 Codex 提供账号密码。
- 能加入但没有回复时，检查启动参数中的玩家名与游戏名是否一致。皮肤由客户端加载，离线身份可能显示默认皮肤。
-  `come` 结合三维 BFS 和局部物理模拟， `follow` 使用 Mineflayer Pathfinder。搜索范围、区块加载、氧气与服务器延迟都会影响结果。复杂地形中可能摔落或卡住，必要时发送 `stop`。
- 当前版本没有常驻 AI 服务或跨存档记忆。游戏消息不会自动唤醒已结束的 Codex 对话，无需 OpenAI API 密钥。
- 在 myfriend 目录运行 `npm test` 可离线验证路线规划。模拟测试不需要登录游戏，也无法替代实机联机测试。
