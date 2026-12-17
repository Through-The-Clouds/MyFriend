# MyFriend

**English** · [简体中文](README.zh-CN.md)

Play Minecraft Java Edition with a companion that runs on your computer. Type `come` in chat to bring it to your position. It can climb ladders, crawl through tunnels, swim around obstacles, and turn logs into planks.

This repository is a fork of Mineflayer. The [companion](myfriend/) uses the npm release of Mineflayer. See the [upstream documentation](docs/README.md) for the library itself.

## v1.1 timed survival

From myfriend run `MYFRIEND_WORLD="world name" npm start -- 25565 PlayerName`. Switch the companion to Survival and type `begin 900` in the terminal for 900 seconds. In chat, use `pause` to interrupt a task, `resume` to retry follow, come or collection, and `finish` to leave early. The timer continues during pauses. Try `go x y z`, `place torch`, `eat bread` or `sleep`.

The local controller drains the queue with `events`, reads state with `snapshot` and replies with `say Hello!`. Conversation and short-term planning require an active Codex session. Node alone provides skills, events and basic defense. Tasks and notes are saved under myfriend/data. Chat appears in the terminal and chat events stay out of the journal. Recheck the game mode after reconnecting.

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

> Read README.md and follow “Instructions for Codex” to join my world. My player name is Steve and my LAN port is 25565. Confirm your position after spawning, then wait for my in-game commands. This is a new world. Start without any previous coordinates or tasks.

### 4. Check the connection

When ChatGPT joins, type `position` in game chat. Walk a few blocks away and type `come`. Send `quit` before closing the world. A new conversation cannot automatically take over an old process. Run only one bot with the same name.

## Instructions for Codex

1. Confirm the exact player name and LAN port. Check for an existing bot process. Run `npm ci` inside `myfriend` on first use or after a lockfile change.
2. From the repository root, use a persistent terminal with standard input. Substitute the values supplied in the current conversation. Skip the first line if already in the companion directory.

   ```sh
   cd myfriend
   node join.cjs 25565 Steve
   ```

3. Keep the session open. After the online message, send `position` to that process. Report the returned position, health, and distance if available. Wait for in-game state before claiming a successful connection.
4. Use `observe` and `inventory` for status. The terminal also supports `preview` and `water-route` for route inspection. Wait for clear instructions before harvesting or dropping items. Send `quit` and confirm exit before changing worlds.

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
