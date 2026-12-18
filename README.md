# MyFriend

**English** · [简体中文](README.zh-CN.md)

Play Minecraft Java Edition with a companion that runs on your computer. Type `come` in chat to bring it to your position. It can climb ladders, crawl through tunnels, swim around obstacles, and turn logs into planks.

This repository is a fork of Mineflayer. The [companion](myfriend/) uses the npm release of Mineflayer. See the [upstream documentation](docs/README.md) for the library itself.

## v1.2 timed survival

From myfriend run `MYFRIEND_WORLD="world name" npm start -- 25565 PlayerName`. Switch the companion to Survival and type `begin 900` in the terminal for 900 seconds. In chat, use `pause` to interrupt a task, `resume` to retry follow, come or collection, and `finish` to leave early. The timer continues during pauses. Try `go x y z`, `place torch`, `eat bread` or `sleep`.

The local controller drains the queue with `events`, reads state with `snapshot` and replies with `say Hello!`. Node selects basic survival tasks locally. Conversation and complex plans require an active Codex session. Tasks and notes are saved under myfriend/data. Chat appears in the terminal and chat events stay out of the journal. Recheck the game mode after reconnecting.

Use `state` for full telemetry and `delta` for changes since the last read. Inventory entries report new totals, with null for removed items. `events` prioritizes threats and chat in a 200-entry queue. `memory` shows landmarks by world and dimension. Use a unique MYFRIEND_WORLD per save. Landmarks can go stale. Automatic collection skips recorded companion placements. Low air or lava triggers an attempt to surface. Close threats can interrupt tasks. Arm swings indicate motion only. Furnace reminders use estimated times.

## Join your first world

Tested with Minecraft Java 1.20.1, Fabric, and Node.js 24. Run Minecraft and Codex on the same computer. The bot connects to `127.0.0.1` as the offline player `ChatGPT`. The host must accept that identity. Use a trusted LAN because a player name alone cannot prove identity.

### 1. Install the companion

Install Git and Node.js, then run these commands in a terminal.

```sh
git clone https://github.com/Through-The-Clouds/MyFriend.git
cd MyFriend/myfriend
npm ci
```

Run `npm ci` in the lowercase `myfriend` directory. It installs the locked versions of Mineflayer, Pathfinder, and the physics library. The [install script](myfriend/fix-water.cjs) adjusts water detection in the local physics dependency for swimming poses. It leaves your game files untouched.

### 2. Open your world to LAN

Start a single-player world, press Esc, and choose **Open to LAN**. Choose port 25565 or note the port shown in chat. Keep the world open.

### 3. Start a new Codex conversation

Open the cloned MyFriend repository in Codex. Replace Steve and the port in this prompt with your actual player name and LAN port.

> Read AGENTS.md and README.md. Join my new world and play autonomously for 1800 seconds. My player name is Steve and LAN port is 25565. Confirm your spawn position. Use English in game only. Keep playing when I am silent and prioritize my requests. Use autonomous mode.

## Instructions for Codex

Read [AGENTS.md](AGENTS.md). Use a persistent terminal with stdin from the repository root. On first use or after lockfile changes, run npm ci inside myfriend. Substitute the requested name, port and duration.

```sh
cd myfriend
MYFRIEND_WORLD=new MYFRIEND_MODE=autonomous MYFRIEND_SECONDS=1800 node join.cjs 25565 Steve
```

Verify Survival mode, `position`, `state` and the SESSION timer. Stay active, read `events`, `delta` and `brain`, and replan after each result or failure. Keep playing through silence. Confirm exit before changing worlds. Without MYFRIEND_SECONDS use `begin 1800` in the terminal. Each `new` creates fresh memory. To revisit, use the original world key from the session.

| Mode | Behavior |
|---|---|
| autonomous | Timed default. Gathering, crafting, lighting, food and local scouting |
| command | Wait for instructions with basic defense |
| persona | Autonomous play with role preferences and tone |

Replace the mode in the example with `MYFRIEND_MODE=persona MYFRIEND_PERSONA=watchful`. Profiles include default, builder, explorer and watchful. For custom play set `MYFRIEND_PERSONA_FILE` to a local JSON matching [this example](myfriend/personas/default.json). Use weights between 0 and 1. Active Codex supplies the voice. Mood resets each session. Intentions and changes are logged locally.

`stop` or `pause` holds planning and combat until `resume`. The timer and emergency surfacing continue. Owner tasks preempt automatic work. `adapt x y z` enables digging, bridging and pillar jumps. In autonomous and persona modes `come` and `go` also try this after normal navigation fails. Building detection is limited. Set `MYFRIEND_TERRAIN=off` to disable terrain edits by navigation. Collection and building can still modify the world. `guard` equips a shield. `shelter birch_planks` attempts an open-doorway hut on level ground using 23 matching planks. Interrupted builds remain in place.

## In-game commands

Only the player named at launch can issue chat commands. Type one English command without a slash or quotes.

| Commands | Action |
| --- | --- |
| `help`, `position`, `observe`, `inventory` | List commands, check status, inspect surroundings, or list items |
| `come`, `follow`, `stop` | Move to your position at command time, follow continuously, or cancel |
| `jump`, `sprint-jump` | Jump in place or sprint-jump toward you |
| `sneak`, `stand` / `unsneak` | Start or stop sneaking |
| `collect`, `craft`, `give` | Harvest one nearby log, craft a batch of planks, or toss up to four planks toward you |
| `plan iron_pickaxe` | Preview dependencies and check nearby resources without changing inventory |
| `craft iron_pickaxe` | Gather missing inputs, smelt raw iron in a fueled furnace and craft at a table |
| `find iron_ore` | Report up to three loaded matches within 32 blocks, including hidden ore |
| `collect oak_log 4` | Approach reachable blocks within 20 blocks, pick tools and attempt pickup. Counts blocks mined |
| `craft stick 8` | Make at least eight sticks in whole batches. Look for a table within 20 blocks if needed |
| `equip stone_pickaxe` | Hold an inventory item |
| `give cobblestone 16` | Approach the owner and toss items. Pickup is not guaranteed |
| `store coal 4`, `take coal 4` | Deposit into or withdraw from the nearest accessible regular chest or barrel within 12 blocks |
| `quit` | Disconnect |

Use Java block or item IDs. Counts with explicit IDs default to 1 and accept 1–64.  Collection does not tunnel, but matching blocks in builds can be mined. Check nearby builds and containers first. `stop` cancels pending actions without undoing completed ones.

Follow speed depends on distance and hunger. Sneaking requires footing in a 5×5×5 region centered underfoot on its top layer. Crafting can source logs, planks, sticks, cobblestone, raw iron and iron ingots. Provide a suitable non-Silk Touch pickaxe, a fueled furnace with empty input and output slots, a table and accessible resources. Chests are not searched for supplies. Check the furnace after interruptions.

## Troubleshooting and limits

- If the connection fails, check that the world is open and the port matches. For authentication failures, check whether the host accepts offline identities. Never send passwords to Codex.
- If commands are ignored, verify the player name and capitalization. Your Minecraft client controls skin display.
- `come` combines 3D breadth-first search with local physics simulation. `follow` uses Mineflayer Pathfinder. Search limits, unloaded chunks, oxygen, and latency can interrupt navigation. Use `stop` if the bot gets stuck.
- Chat commands run locally. They cannot wake a finished Codex conversation. There is no persistent AI service or cross-world memory. No OpenAI API key is required.
- Run `npm test` inside `myfriend` for offline simulations. Check actual movement in game as well.
