# EMBERWOOD: The Long Night

A top-down 2D survival game for the make.fun "best survival game" bounty.
One fixed forest clearing, three nights, one signal fire. All art is procedural
Canvas and all sound is procedural WebAudio — no external assets, no network.

## Play

Open `game/index.html` in desktop Chrome (or serve `game/` with any static
server). No install, no network.

| Key | Action |
| --- | --- |
| WASD / arrows | Move |
| E | Gather / feed fire / repair (repair first, then feed, then gather) |
| Q | Eat a berry (+25 hunger) |
| Space | Swing a stick (drives wolves back) |
| 1–6 | Select building: Fire, Wall, Shelter, Trap, Chest, Signal |
| B | Cycle building selection |
| R | Rotate wall (flat / upright) |
| X | Demolish nearest building (half refund) |
| Click | Place the selected building at the ghost preview |
| P | Pause · M | Mute |

## Survive

- **Night 1** — clear sky, one wolf. Gather wood, stone and berries; build a campfire.
- **Night 2** — heavy rain, the fire burns 1.6× faster, two wolves.
- **Night 3** — snowstorm, severe cold, three faster wolves. Build the **signal fire**
  (8 wood + 4 stone) and light it.
- **Win:** survive all three nights **and** light the signal fire. **Lose:** health hits 0.

Warmth drains at night (faster in rain, fastest in snow). A lit campfire restores
warmth and health — but only while you are not starving: a starving survivor by
the fire still loses health. Shelter restores warmth and blocks the rain penalty.
Walls block wolves (they chew through them), spike traps hurt and scare wolves,
chests raise your carry caps, and every building has durability you can repair
with wood.

## Test hooks

- `?seed=N` — deterministic world
- `?shot=day|night|build|dawn|rain|snow` — staged scenes for screenshots
- `?ff=N` — fast-forward
- `?selftest=1` — runs the built-in checks (38) and reports PASS/FAIL

## Build the dossier

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and writes
`dossier.json` with the vendored make.fun library (`vendor/makefun-game.ts`).
