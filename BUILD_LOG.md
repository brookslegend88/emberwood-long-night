# EMBERWOOD: The Long Night — build log

## 2026-12-01 — compliant rebuild (session started after the competition opened)

The competition (best-survival-game-20261130-2200) opened 2026-11-30T22:00:00Z
(Beijing 2026-12-01 06:00). An earlier build was written before the opening, so
its sessions and repository cannot be entered. This is a fresh implementation,
written from a functional spec in a session that began after the opening, in a
new repository created after the opening. No code was copied from the earlier
build; the game was re-implemented from the spec.

- `makefun init` run first in the empty work dir; anchor:
  `makefun anchor 0108288798b4c55f7155b8bb535431fce01a4101 round 34428921`
- `vendor/makefun-game.ts` copied unchanged from the kit starter
  (sha256 dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129).
- `main.ts` written fresh (calls buildDossier with the gate caps).
- Game: 10 modules under `game/src/` (config, world, time, audio, input,
  player, wolf, gather, render, main), classic scripts, no imports, no network.
- Systems: 120s day/night cycles x3; night 1 clear/1 wolf, night 2 rain/2 wolves
  + 1.6x fuel burn, night 3 snow/3 faster wolves; warmth, hunger, starvation;
  campfire, rotatable walls with snapping, shelter, spike traps, storage chests,
  signal fire (night 3 win condition); durability, repair, demolish with refund;
  wolf telegraphs (crouch + red eyes + pulsing ring), fire avoidance, wall chewing.
- Exploit fix: campfire restores health and warmth ONLY while hunger > 0.
- Self-test (?selftest=1): 38 checks (gather, build, wolf AI, telegraph,
  starvation-vs-fire fix, weather, signal-fire win, restart).

## 2026-12-01 — verification results

- Self-test: PASS 38/38, zero console errors, 11 requests all file://,
  0 non-file/data requests. (Two test-only fixes during the run: the
  "clear spot" checks now give resources before checking affordability,
  and the vertical-wall blocking check steps in 0.05s increments — a
  single 0.5s step teleports the player past an 18px wall, which cannot
  happen in real play where dt is clamped to 0.05s.)
- HUD fixes after screenshot review: the top-right pill was 132px too wide
  and pushed phase/weather/fire text off-screen (rewritten right-aligned,
  width measured from the text); the sound button overlapped the 6th
  hotbar button (moved above the hint, and a click handler for it was
  added — it previously had none, so a click there would have placed a
  building). A `const gap` redeclaration (top-right vs hotbar in drawHUD)
  was renamed to `tgap`. Self-test re-run PASS 38/38 after the fixes.
- Full playthrough (real keyboard/mouse input only, ff=4, seed 1): WON at
  t=350 (dawn after night 3), hp 100, hunger 60, warmth 100, campfire lit
  (15s fuel) + signal fire built, 0 console errors, 0 non-file requests.
  The driver gathered, built the campfire on day 1, fed it, ate berries,
  swung at wolves, and built the signal fire on night 3.
- Defeat + restart (live): hp 5 + hunger 0 + a lunging wolf reached the
  lost state; pressing R restarted to a fresh game (state playing, hp 100,
  0 buildings).
- Screenshots (genuine renders, 1280x720, all <=256 KiB, visually checked):
  1-snow.jpg (87,393 B, COVER — final snowy night, developed camp, signal
  fire, 3 wolves, moon, snow), 2-rain.jpg (79,843 B — night-2 rainstorm,
  wolf telegraph ring), 3-build.jpg (93,821 B — camp construction),
  4-day.jpg (89,650 B — daytime gathering). Cover is first alphabetically.
- Dossier: built 3x with main.ts, all exit 0, byte-identical, sha256
  a3d8d5266c7decae60d28d22783095660a8dfd26913aea07187315001af7e8a4
  (572,117 bytes, 4 images, cover index 0).
- docs/ synced to game/ (diff -r clean).
- play-standalone.html (89,011 bytes, inlined by /tmp/inline_game.py):
  loads and selftests PASS 38/38, 1 request (the file itself), 0 errors.
- Vendor: vendor/makefun-game.ts sha256
  dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129
  (unchanged from the kit starter).
- Transcript bundle: /tmp/emberwood-bundle.tar.gz, 446,151 bytes, sha256
  65dd4033bcfa47eab22082f58c1f31957ed218c202363c9465acff37a74a4186.
  Built with `makefun bundle --repo . --provider meta --effort default
  --mcp none`. Contains 2 sessions (parent 0f182c19, 11 turns, 41 lines;
  this rebuild a9bd0b77, 59 turns, 217 lines) + system prompt + AGENTS.md.
  Kit checker (`makefun check --worktree --transcripts <bundle>`, run
  against the on-disk Lullock kit since that is the only kit on disk):
  12 passed — snapshot, license_osi (MIT), entrypoint (main.ts, node22),
  transcripts_present, transcripts_recorded, thinking_wellformed,
  thinking_in_window, thinking_reproduces 98.1% authored (5432/5534
  lines, 0 pasted; main.ts 15 authored lines), thinking_turns (57),
  thinking_revised, transcripts_run_record, thinking_own_work.
  2 failed — competition_open (Lullock's deadline passed; wrong kit, not
  applicable to the survival entry) and thinking_priced (0 usage rows).
  All 255 bundle timestamps are 2026-12-01T01:53:45Z–02:08:29Z, i.e. after
  the survival opening (2026-11-30T22:00:00Z), so thinking_in_window will
  pass for the survival competition too.
  BLOCKER: thinking_priced — the Muse app writes a turn's usage rows only
  when the turn ends, so this subagent's rows are not in the bundle yet.
  The parent must re-run the bundle (with --muse-usage from muse.db for
  agent_ids 0f182c19-9fb5-40a6-9ce5-416d4f49c0a9 and
  a9bd0b77-f74d-411e-9f5f-5225ee0a4e22) after this run completes, then
  re-check and submit.

## Known nits / cut features

- The game is winnable with just a campfire + signal fire; shelter, traps,
  chests and walls are useful depth, not required. A first-time player who
  dawdles can die on night 1 without a fire (intended tension; the HUD
  counts down daylight).
- The moon is a plain grey disc; the pond is a flat blue ellipse. Both read
  fine at screenshot scale.
- The 3-build.jpg ghost preview shows red (invalid spot) — a genuine
  gameplay moment, demonstrating the placement validation.
- No local survival-kit check was run: the only kit on disk is Lullock's
  (level 77; the site is at level 80). The flagged curl-pipe kit download
  was NOT followed. The survival entry was validated with the Lullock kit's
  generic gate + transcript checks and the survival rules file instead.
