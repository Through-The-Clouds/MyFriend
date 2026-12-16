# MyFriend

**English** · [简体中文](README.zh-CN.md)

Play Minecraft Java Edition with a companion that runs on your computer. Type `come` in chat to bring it to your position. It can climb ladders, crawl through tunnels, swim around obstacles, and turn logs into planks.

This repository is a fork of Mineflayer. The [companion](myfriend/) uses the npm release of Mineflayer. See the [upstream documentation](docs/README.md) for the library itself.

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
| `quit` | Disconnect |

## Troubleshooting and limits

- If the connection fails, check that the world is open and the port matches. For authentication failures, check whether the host accepts offline identities. Never send passwords to Codex.
- If commands are ignored, verify the player name and capitalization. Your Minecraft client controls skin display.
- `come` combines 3D breadth-first search with local physics simulation. `follow` uses Mineflayer Pathfinder. Search limits, unloaded chunks, oxygen, and latency can interrupt navigation. Use `stop` if the bot gets stuck.
- Chat commands run locally. They cannot wake a finished Codex conversation. There is no persistent AI service or cross-world memory. No OpenAI API key is required.
- Run `npm test` inside `myfriend` for offline simulations. Check actual movement in game as well.
