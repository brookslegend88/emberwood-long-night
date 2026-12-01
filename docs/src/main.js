// EMBERWOOD: The Long Night — game loop, states, test hooks, self-test.
(function (EW) {
  const CFG = EW.CFG;

  EW.createGame = function (seed) {
    const world = EW.createWorld(seed);
    const game = {
      seed: seed, world: world, clock: EW.createClock(),
      player: null, buildings: [], wolves: [], fx: [],
      state: 'title', time: 0, ff: 1, staged: false,
      toast: '', toastT: 0, signalLit: false, winT: 0,
      stats: { gathered: 0, built: 0, swings: 0 },
    };
    game.player = EW.createPlayer(world);
    return game;
  };

  EW.resetGame = function (game) {
    const fresh = EW.createGame(game.seed);
    Object.keys(fresh).forEach((k) => { game[k] = fresh[k]; });
    game.state = 'playing';
  };

  // One simulation step (used by the live loop and by the self-test).
  EW.step = function (game, dt) {
    if (game.state !== 'playing') return;
    game.time += dt;
    const events = EW.tickClock(game.clock, dt);
    events.forEach((ev) => {
      if (ev.type === 'phase' && ev.to === 'night') {
        EW.spawnNightWolves(game, ev.night);
        if (ev.night === 2) EW.Sound.setRain(true);
        if (ev.night === 3) EW.Sound.setRain(false);
        game.toast = ev.night === 1 ? 'Night 1 — a wolf hunts' : ev.night === 2 ? 'Night 2 — rain, two wolves' : 'Night 3 — snowstorm, three wolves';
        game.toastT = 3;
      }
      if (ev.type === 'phase' && ev.to === 'dawn') {
        EW.regrowAtDawn(game.world);
        EW.Sound.dawn();
        game.toast = 'Dawn — the wolves retreat';
        game.toastT = 3;
        EW.Sound.setRain(false);
      }
      if (ev.type === 'dawn' && game.clock.cycle === 2) {
        // Dawn after the third night: the verdict.
        if (game.signalLit) { game.state = 'won'; EW.Sound.win(); }
        else { game.state = 'lost'; game.loseReason = 'no-signal'; EW.Sound.lose(); }
      }
    });
    EW.movePlayer(game, dt);
    EW.tickBuildings(game, dt);
    game.wolves.forEach((w) => EW.updateWolf(game, w, dt));
    game.wolves = game.wolves.filter((w) => w.state !== 'gone');
    EW.tickStats(game, dt);
    if (EW.nearestLitFire(game, game.player.x, game.player.y, 9999)) EW.Sound.crackle(dt);
    // FX and toast lifetimes.
    game.fx.forEach((f) => { f.t += dt; });
    game.fx = game.fx.filter((f) => f.t < 1.2);
    if (game.toastT > 0) game.toastT -= dt;
    if (game.player.hp <= 0 && game.state === 'playing') {
      game.state = 'lost'; game.loseReason = 'hp';
      EW.Sound.lose(); EW.Sound.setRain(false);
    }
  };

  // ---- input actions, once per frame ----
  EW.handleInput = function (game) {
    const I = EW.Input;
    if (game.state === 'title') {
      if (I.hit('Enter') || I.mouse.clicked) { game.state = 'playing'; EW.Sound.ensure(); EW.Sound.click(); }
      return;
    }
    if (game.state === 'won' || game.state === 'lost') {
      if (I.hit('r') || I.hit('Enter')) EW.resetGame(game);
      return;
    }
    if (I.hit('p')) {
      game.state = game.state === 'paused' ? 'playing' : 'paused';
      return;
    }
    if (game.state === 'paused') return;
    if (I.hit('m')) EW.Sound.toggleMute();
    if (I.hit('e')) EW.doContextAction(game);
    if (I.hit('q')) EW.eatBerry(game);
    if (I.hit(' ')) { EW.swingStick(game); game.stats.swings++; }
    if (I.mouse.clicked) {
      // Clicking the sound toggle mutes/unmutes.
      if (EW.Input.mouse.x >= CFG.W - 108 && EW.Input.mouse.x <= CFG.W - 14 &&
          EW.Input.mouse.y >= CFG.H - 82 && EW.Input.mouse.y <= CFG.H - 60) {
        EW.Sound.toggleMute();
        return;
      }
      // Clicking the hotbar selects a building; clicking the scene places it.
      if (EW.Input.mouse.y > CFG.H - 50) {
        const firstX = CFG.W - 14 - (86 + 6) * 6 + 6;
        const idx = Math.floor((EW.Input.mouse.x - firstX) / 92);
        if (idx >= 0 && idx < 6) EW.Input.buildIndex = idx;
      } else {
        EW.tryBuild(game);
      }
    }
    if (I.hit('x')) EW.demolishNearest(game);
  };

  // ---- staged scenes for screenshots (?shot=...) ----
  EW.stageShot = function (game, shot) {
    game.staged = true;
    game.state = 'playing';
    const p = game.player;
    const give = (w, s, b) => { p.inv.wood = w; p.inv.stone = s; p.inv.berry = b; };
    const buildAt = (kind, x, y, vertical) => {
      const b = EW.createBuilding(kind, x, y, vertical);
      b.born = 0;
      game.buildings.push(b);
      return b;
    };
    if (shot === 'day') {
      game.clock.t = 20;
      const bush = game.world.bushes[0];
      p.x = bush.x + 40; p.y = bush.y + 10;
      give(4, 2, 1);
    } else if (shot === 'night') {
      game.clock.t = 60 + 10 + 12;
      EW.tickClock(game.clock, 0);
      buildAt('campfire', 640, 420);
      EW.spawnNightWolves(game, 1);
      const w = game.wolves[0];
      w.x = 760; w.y = 480; w.state = 'stalk';
      p.x = 620; p.y = 430;
      give(6, 4, 3);
    } else if (shot === 'build') {
      game.clock.t = 25;
      buildAt('campfire', 640, 420);
      buildAt('shelter', 540, 330);
      buildAt('wall', 700, 470, false);
      buildAt('chest', 590, 480);
      p.x = 640; p.y = 470;
      give(9, 6, 4);
      game.toast = 'Campfire built'; game.toastT = 5;
    } else if (shot === 'dawn') {
      game.clock.t = 60 + 10 + 40 + 4;
      EW.tickClock(game.clock, 0);
      buildAt('campfire', 640, 420);
      p.x = 620; p.y = 440;
      give(5, 3, 2);
    } else if (shot === 'rain') {
      game.clock.t = 120 + 60 + 10 + 15;
      EW.tickClock(game.clock, 0);
      buildAt('campfire', 640, 420);
      buildAt('shelter', 545, 335);
      buildAt('wall', 700, 470, false);
      buildAt('wall', 700, 400, true);
      EW.spawnNightWolves(game, 2);
      const w0 = game.wolves[0], w1 = game.wolves[1];
      w0.x = 760; w0.y = 500; w0.state = 'windup'; w0.windupT = 999; // hold the telegraph for the shot
      w1.x = 520; w1.y = 540; w1.state = 'stalk';
      p.x = 620; p.y = 435;
      give(7, 4, 2);
      EW.Sound.setRain(true);
    } else if (shot === 'snow') {
      game.clock.t = 240 + 60 + 10 + 18;
      EW.tickClock(game.clock, 0);
      buildAt('campfire', 610, 430);
      buildAt('signal', 690, 380);
      game.signalLit = true;
      buildAt('shelter', 530, 340);
      buildAt('chest', 580, 490);
      buildAt('trap', 740, 500);
      buildAt('trap', 540, 520);
      buildAt('wall', 700, 540, false);
      buildAt('wall', 760, 460, true);
      EW.spawnNightWolves(game, 3);
      const w0 = game.wolves[0], w1 = game.wolves[1], w2 = game.wolves[2];
      w0.x = 780; w0.y = 500; w0.state = 'windup'; w0.windupT = 999;
      w1.x = 500; w1.y = 520; w1.state = 'stalk';
      w2.x = 820; w2.y = 330; w2.state = 'stalk';
      p.x = 615; p.y = 445;
      p.hp = 86; p.hunger = 65; p.warmth = 67;
      give(6, 3, 2);
    }
  };

  // ---- self-test ----
  EW.runSelftest = function (game) {
    const checks = [];
    const check = (name, fn) => {
      EW.resetGame(game);
      game.state = 'playing';
      try {
        const ok = fn();
        checks.push({ name: name, ok: !!ok });
      } catch (e) {
        checks.push({ name: name, ok: false, error: String(e && e.message || e) });
      }
    };
    const stepN = (n, dt) => { for (let i = 0; i < n; i++) EW.step(game, dt || 0.1); };
    const nearNode = (kind) => {
      const nodes = kind === 'tree' ? game.world.trees : kind === 'rock' ? game.world.rocks : game.world.bushes;
      const n = nodes.find((x) => x.amount > 0) || nodes[0];
      game.player.x = n.x + n.r + 20; game.player.y = n.y;
      return n;
    };
    const giveRes = (w, s, b) => { game.player.inv.wood = w; game.player.inv.stone = s; game.player.inv.berry = b; };
    const setClock = (t) => { game.clock.t = t; EW.tickClock(game.clock, 0); };

    check('world has nodes', () => game.world.trees.length > 10 && game.world.rocks.length > 5 && game.world.bushes.length > 5);
    check('pond placed', () => game.world.pond.rx > 50 && game.world.pond.x > 500);
    check('player moves right', () => {
      const x0 = game.player.x;
      EW.Input.keys.d = true; EW.movePlayer(game, 0.5); EW.Input.keys.d = false;
      return game.player.x > x0;
    });
    check('gather gives a berry', () => {
      nearNode('bush');
      const before = game.player.inv.berry;
      EW.doContextAction(game);
      return game.player.inv.berry === before + 1;
    });
    check('eat restores hunger', () => {
      game.player.inv.berry = 2; game.player.hunger = 50;
      EW.eatBerry(game);
      return game.player.hunger > 50;
    });
    check('campfire builds', () => {
      giveRes(5, 5, 0); EW.Input.buildIndex = 0;
      EW.Input.mouse.x = game.player.x + 50; EW.Input.mouse.y = game.player.y;
      return !!EW.tryBuild(game) && game.buildings.some((b) => b.kind === 'campfire');
    });
    check('wall builds', () => {
      giveRes(6, 0, 0); EW.Input.buildIndex = 1;
      EW.Input.mouse.x = game.player.x + 60; EW.Input.mouse.y = game.player.y + 20;
      return !!EW.tryBuild(game) && game.buildings.some((b) => b.kind === 'wall');
    });
    check('clock reaches night', () => {
      setClock(75);
      return game.clock.phase === 'night';
    });
    check('wolf closes in at night', () => {
      setClock(75);
      EW.spawnNightWolves(game, 1);
      const w = game.wolves[0];
      const d0 = EW.dist(w.x, w.y, game.player.x, game.player.y);
      stepN(60, 0.2);
      return EW.dist(w.x, w.y, game.player.x, game.player.y) < d0;
    });
    check('wolf bite hurts', () => {
      setClock(75);
      EW.spawnNightWolves(game, 1);
      const w = game.wolves[0];
      w.x = game.player.x + 30; w.y = game.player.y; w.state = 'lunge';
      w.vx = -100; w.vy = 0; w.biteCd = 0;
      const hp0 = game.player.hp;
      stepN(5, 0.1);
      return game.player.hp < hp0;
    });
    check('swing drives the wolf back', () => {
      setClock(75);
      EW.spawnNightWolves(game, 1);
      const w = game.wolves[0];
      w.x = game.player.x + 50; w.y = game.player.y; w.state = 'stalk';
      const d0 = EW.dist(w.x, w.y, game.player.x, game.player.y);
      game.player.swingCd = 0;
      EW.swingStick(game);
      return EW.dist(w.x, w.y, game.player.x, game.player.y) > d0;
    });
    check('wolf telegraphs its attack', () => {
      setClock(75);
      EW.spawnNightWolves(game, 1);
      const w = game.wolves[0];
      w.x = game.player.x + 120; w.y = game.player.y; w.state = 'stalk'; w.biteCd = 0;
      stepN(5, 0.1);
      return w.state === 'windup' || w.state === 'lunge';
    });
    check('clear spot found for vertical wall', () => {
      giveRes(6, 0, 0);
      EW.Input.buildIndex = 1; EW.Input.wallVertical = true;
      EW.Input.mouse.x = game.player.x + 60; EW.Input.mouse.y = game.player.y;
      return EW.spotValid(game, EW.ghostSpot(game)).ok;
    });
    check('vertical wall builds', () => {
      giveRes(6, 0, 0);
      EW.Input.buildIndex = 1; EW.Input.wallVertical = true;
      EW.Input.mouse.x = game.player.x + 60; EW.Input.mouse.y = game.player.y;
      const b = EW.tryBuild(game);
      return !!b && b.vertical && EW.buildingSize(b).w === 18 && EW.buildingSize(b).h === 68;
    });
    check('vertical wall blocks', () => {
      giveRes(6, 0, 0);
      EW.Input.buildIndex = 1; EW.Input.wallVertical = true;
      EW.Input.mouse.x = game.player.x + 40; EW.Input.mouse.y = game.player.y;
      EW.tryBuild(game);
      const x0 = game.player.x;
      EW.Input.keys.d = true;
      for (let i = 0; i < 10; i++) EW.movePlayer(game, 0.05);
      EW.Input.keys.d = false;
      return game.player.x < x0 + 40;
    });
    check('hunger drains', () => {
      const h0 = game.player.hunger;
      stepN(20, 0.5);
      return game.player.hunger < h0;
    });
    check('berries regrow at dawn', () => {
      game.world.bushes.forEach((b) => { b.amount = 0; });
      EW.regrowAtDawn(game.world);
      return game.world.bushes.every((b) => b.amount === b.max);
    });
    check('warmth drains at night', () => {
      setClock(75);
      const w0 = game.player.warmth;
      stepN(20, 0.5);
      return game.player.warmth < w0;
    });
    check('fire restores warmth', () => {
      setClock(75);
      giveRes(5, 5, 0); EW.Input.buildIndex = 0;
      EW.Input.mouse.x = game.player.x + 50; EW.Input.mouse.y = game.player.y;
      EW.tryBuild(game);
      game.player.warmth = 40; game.player.hunger = 80;
      stepN(20, 0.5);
      return game.player.warmth > 40;
    });
    check('night 2 weather is rain', () => {
      setClock(120 + 75);
      return game.clock.weather === 'rain' && game.clock.night === 2;
    });
    check('clear spot found for shelter', () => {
      giveRes(8, 0, 0);
      EW.Input.buildIndex = 2;
      EW.Input.mouse.x = game.player.x + 60; EW.Input.mouse.y = game.player.y;
      return EW.spotValid(game, EW.ghostSpot(game)).ok;
    });
    check('shelter builds', () => {
      giveRes(8, 0, 0); EW.Input.buildIndex = 2;
      EW.Input.mouse.x = game.player.x + 60; EW.Input.mouse.y = game.player.y;
      return !!EW.tryBuild(game) && game.buildings.some((b) => b.kind === 'shelter');
    });
    check('shelter restores warmth in rain', () => {
      setClock(120 + 75);
      giveRes(8, 0, 0); EW.Input.buildIndex = 2;
      EW.Input.mouse.x = game.player.x + 60; EW.Input.mouse.y = game.player.y;
      const b = EW.tryBuild(game);
      game.player.x = b.x; game.player.y = b.y;
      game.player.warmth = 40; game.player.hunger = 80;
      stepN(20, 0.5);
      return game.player.warmth > 40;
    });
    check('trap builds', () => {
      giveRes(5, 5, 0); EW.Input.buildIndex = 3;
      EW.Input.mouse.x = game.player.x + 60; EW.Input.mouse.y = game.player.y;
      return !!EW.tryBuild(game) && game.buildings.some((b) => b.kind === 'trap');
    });
    check('trap hurts the wolf', () => {
      setClock(75);
      giveRes(5, 5, 0); EW.Input.buildIndex = 3;
      EW.Input.mouse.x = game.player.x + 60; EW.Input.mouse.y = game.player.y;
      const b = EW.tryBuild(game);
      EW.spawnNightWolves(game, 1);
      const w = game.wolves[0];
      w.x = b.x; w.y = b.y; w.state = 'stalk';
      const hp0 = w.hp;
      stepN(5, 0.1);
      return w.hp < hp0;
    });
    check('chest builds', () => {
      giveRes(6, 4, 0); EW.Input.buildIndex = 4;
      EW.Input.mouse.x = game.player.x + 60; EW.Input.mouse.y = game.player.y;
      return !!EW.tryBuild(game) && game.buildings.some((b) => b.kind === 'chest');
    });
    check('chest raises carry cap', () => {
      const before = EW.caps(game).wood;
      giveRes(6, 4, 0); EW.Input.buildIndex = 4;
      EW.Input.mouse.x = game.player.x + 60; EW.Input.mouse.y = game.player.y;
      EW.tryBuild(game);
      return EW.caps(game).wood === before + CFG.CHEST_BONUS.wood;
    });
    check('pockets fill at the cap', () => {
      game.player.inv.wood = EW.caps(game).wood;
      nearNode('tree');
      const before = game.player.inv.wood;
      EW.doContextAction(game);
      return game.player.inv.wood === before;
    });
    check('repair mends a wall', () => {
      giveRes(10, 0, 0); EW.Input.buildIndex = 1;
      EW.Input.mouse.x = game.player.x + 60; EW.Input.mouse.y = game.player.y;
      const b = EW.tryBuild(game);
      b.durability = 20;
      game.player.x = b.x; game.player.y = b.y + 40;
      EW.doContextAction(game);
      return b.durability > 20;
    });
    check('demolish removes the wall', () => {
      giveRes(6, 0, 0); EW.Input.buildIndex = 1;
      EW.Input.mouse.x = game.player.x + 60; EW.Input.mouse.y = game.player.y;
      EW.tryBuild(game);
      EW.demolishNearest(game);
      return !game.buildings.some((b) => b.kind === 'wall');
    });
    check('demolish refunds half the wood', () => {
      giveRes(6, 0, 0); EW.Input.buildIndex = 1;
      EW.Input.mouse.x = game.player.x + 60; EW.Input.mouse.y = game.player.y;
      EW.tryBuild(game);
      const before = game.player.inv.wood;
      EW.demolishNearest(game);
      return game.player.inv.wood === before + Math.floor(CFG.COSTS.wall.wood * CFG.BUILD.demolishRefund);
    });
    check('day 3 weather is overcast', () => {
      setClock(240 + 10);
      return game.clock.weather === 'overcast' && game.clock.cycle === 2;
    });
    check('signal fire builds on night 3', () => {
      setClock(240 + 75);
      giveRes(10, 6, 0); EW.Input.buildIndex = 5;
      EW.Input.mouse.x = game.player.x + 60; EW.Input.mouse.y = game.player.y;
      return !!EW.tryBuild(game) && game.buildings.some((b) => b.kind === 'signal');
    });
    check('signal fire lit counts as win', () => {
      setClock(240 + 75);
      giveRes(10, 6, 0); EW.Input.buildIndex = 5;
      EW.Input.mouse.x = game.player.x + 60; EW.Input.mouse.y = game.player.y;
      EW.tryBuild(game);
      game.signalLit = true;
      // Step through the dawn that ends night 3 (t=350) rather than jumping past it.
      setClock(349);
      stepN(10, 0.2);
      return game.state === 'won';
    });
    check('fire does not out-heal starvation', () => {
      setClock(75);
      giveRes(5, 5, 0); EW.Input.buildIndex = 0;
      EW.Input.mouse.x = game.player.x + 50; EW.Input.mouse.y = game.player.y;
      EW.tryBuild(game);
      game.player.hunger = 0; game.player.hp = 60; game.player.warmth = 80;
      stepN(20, 0.5);
      return game.player.hp < 60;
    });
    check('night 3 weather is snow', () => {
      setClock(240 + 75);
      return game.clock.weather === 'snow' && game.clock.night === 3;
    });
    check('night 3 sends three wolves', () => {
      setClock(240 + 75);
      EW.spawnNightWolves(game, 3);
      return game.wolves.length === 3;
    });
    check('restart works', () => {
      game.state = 'lost';
      EW.resetGame(game);
      return game.state === 'playing' && game.player.hp === 100 && game.buildings.length === 0;
    });

    const passed = checks.filter((c) => c.ok).length;
    return { passed: passed, total: checks.length, checks: checks, ok: passed === checks.length };
  };

  // ---- boot ----
  EW.boot = function () {
    const params = new URLSearchParams(window.location.search);
    const seed = Number(params.get('seed') || 1);
    const game = EW.createGame(seed);
    game.ff = Number(params.get('ff') || 1) || 1;
    const canvas = document.getElementById('game');
    const ctx = canvas.getContext('2d');
    EW.Input.attach(canvas, () => EW.Sound.ensure());

    const shot = params.get('shot');
    if (shot) EW.stageShot(game, shot);

    window.__emberwood = {
      game: game, version: 'long-night-rebuild-1',
      selftest: null,
      state: () => ({ state: game.state, hp: game.player.hp, hunger: game.player.hunger, warmth: game.player.warmth, night: game.clock.night, phase: game.clock.phase, buildings: game.buildings.length, wolves: game.wolves.length }),
    };

    if (params.get('selftest') === '1') {
      const result = EW.runSelftest(game);
      window.__emberwood.selftest = result;
      // Draw the result on the canvas for the test runner to read.
      const drawResult = () => {
        ctx.fillStyle = '#111';
        ctx.fillRect(0, 0, CFG.W, CFG.H);
        ctx.fillStyle = result.ok ? '#7fd67f' : '#ff8a7a';
        ctx.font = 'bold 28px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(result.ok ? 'SELFTEST PASS' : 'SELFTEST FAIL', CFG.W / 2, 60);
        ctx.font = '16px monospace';
        ctx.textAlign = 'left';
        result.checks.forEach((c, i) => {
          ctx.fillStyle = c.ok ? '#b8e6a0' : '#ff9a8a';
          ctx.fillText((c.ok ? 'PASS ' : 'FAIL ') + c.name + (c.error ? ' — ' + c.error : ''), 40, 100 + i * 20);
        });
        document.title = 'SELFTEST ' + (result.ok ? 'PASS' : 'FAIL') + ' :: ' + result.checks.map((c) => (c.ok ? 'PASS ' : 'FAIL ') + c.name).join(' | ');
      };
      drawResult();
      return;
    }

    let last = performance.now();
    const frame = (now) => {
      const rawDt = Math.min(0.05, (now - last) / 1000);
      last = now;
      EW.handleInput(game);
      if (game.state === 'playing') EW.step(game, rawDt * game.ff);
      EW.render(ctx, game, game.time);
      EW.Input.endFrame();
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', EW.boot);
  else EW.boot();
})(window.EW = window.EW || {});
