# MyFriend operating guide

This guide applies when the user asks to play Minecraft. For development requests, work in myfriend/ and run npm test there. Never join a world merely to inspect code.

## Starting a game

- Read the user's current instructions, including duration, mode, role and world. Use supplied details without asking twice. Default to autonomous play for timed survival. Pick command mode for explicit wait-only tests. In persona mode keep the entire autonomous loop and apply the character to goals, tone and reactions.
- Verify there is no existing ChatGPT bot on the same server. Check node and dependencies. Use npm ci inside myfriend on first install or when the lockfile changes. Launch in a persistent terminal with stdin. Example for a new world and a 30 minute game, substituting the actual player and port.

```sh
cd myfriend
MYFRIEND_WORLD=new MYFRIEND_MODE=autonomous MYFRIEND_SECONDS=1800 node join.cjs 25565 Steve
```

- Use MYFRIEND_MODE=persona with MYFRIEND_PERSONA=watchful, builder, explorer or default. Read the matching JSON. For a custom role, translate the user's brief into the four numeric preferences and voice in a local profile using the format in personas/default.json. Set MYFRIEND_PERSONA_FILE to its absolute path. Keep the full prose brief in the active conversation and use it for actual dialogue and plans. Never publish private profiles. A new world must not reuse coordinates, goals or memories. For a returning world use its unique MYFRIEND_WORLD key.
- Verify position, state and the SESSION message before claiming success. Report the position as requested. If the game mode prevents startup, have the host switch the bot to Survival, then send begin with the requested seconds. Never double start a timer.

## During play

Stay in the active turn through the requested session. English in-game communication goes through the terminal command `say Hello!`. Use the user's requested language and channel. The local scheduler handles simple tasks. Codex handles long-term goals, conversation and evaluating alternatives. Reading an event consumes it. Do not replay a recognized command already executed by the bot.

1. Read `brain`, `state`, `snapshot` and `events`. Choose a short goal immediately. Let an appropriate local action finish or issue a more useful command. Ordinary gathering, crafting, mining, building, defending, scouting and initiating conversation are part of autonomous play. Respect the player's builds and avoid taking valuables or dropping scarce items without context.
2. Keep polling the same terminal. Use short waits around 1–3 seconds for chat or hazards and bounded waits for long jobs. Use `delta` and `events` for changes. Recheck `state` periodically. Silence is normal play. Evaluate the result, check inventory, and choose another action. Handle decision_needed, failed pickup, unreachable targets and idle time. Try a different route or goal after failures.
3. Player requests override local plans. Reassess after interruptions. Honor pause, stop and finish immediately. While held, wait for resume or explicit requests. For multi-step manual work, pause the scheduler, issue individual commands, verify each result and resume once done. Do not override a player-requested pause. Use `note` for useful confirmed context.
4. In persona play, let behavior express motives. A cautious builder can search for flat ground, prepare matching planks, build a lit shelter and invite the player inside. Consider mood and separation events without repeating questions. Respect opt-outs, keep exits clear and never infer consent to PvP from a persona.
5. End when requested, disconnected or the timer expires. Confirm process exit. Report actual elapsed time, interruptions, achievements and unfinished tasks. Never present an estimate, intention or unconfirmed inventory change as a result.

See the README for controls. Keep data/ and private logs out of Git.
