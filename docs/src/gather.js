// EMBERWOOD: The Long Night — buildings: placement, snapping, fuel, repair, demolish.
(function (EW) {
  const CFG = EW.CFG;

  EW.createBuilding = function (kind, x, y, vertical) {
    const b = { kind: kind, x: x, y: y, vertical: !!vertical, durability: CFG.DURABILITY[kind], fuel: 0, lit: false, born: 0 };
    if (kind === 'campfire') { b.fuel = CFG.FIRE.fuelStart; b.lit = true; }
    if (kind === 'signal') { b.fuel = 90; b.lit = true; }
    return b;
  };

  EW.buildingSize = function (b) {
    if (b.kind === 'wall') return b.vertical ? { w: 18, h: 68 } : { w: 68, h: 18 };
    if (b.kind === 'shelter') return { w: 96, h: 62 };
    if (b.kind === 'campfire' || b.kind === 'signal') return { w: 44, h: 44 };
    if (b.kind === 'trap') return { w: 40, h: 40 };
    return { w: 44, h: 36 }; // chest
  };

  EW.canAfford = function (game, kind) {
    const c = CFG.COSTS[kind];
    return game.player.inv.wood >= c.wood && game.player.inv.stone >= c.stone;
  };

  EW.payCost = function (game, kind) {
    const c = CFG.COSTS[kind];
    game.player.inv.wood -= c.wood;
    game.player.inv.stone -= c.stone;
  };

  // Ghost preview for the selected building at the mouse (or in front of the player).
  EW.ghostSpot = function (game) {
    const p = game.player;
    const kind = EW.Input.selectedBuild();
    const mx = EW.Input.mouse.x || p.x + 60 * p.face;
    const my = EW.Input.mouse.y || p.y;
    let x = mx, y = my;
    if (kind === 'wall') {
      x = Math.round(x / CFG.BUILD.grid) * CFG.BUILD.grid;
      y = Math.round(y / CFG.BUILD.grid) * CFG.BUILD.grid;
      // Snap to the end of a nearby wall so walls join without overlapping.
      const near = EW.nearestBuilding(game, x, y, 60);
      if (near && near.kind === 'wall') {
        const s = EW.buildingSize(near);
        const ns = EW.buildingSize({ kind: 'wall', vertical: EW.Input.wallVertical });
        if (!near.vertical && !EW.Input.wallVertical) {
          x = near.x + (x >= near.x ? s.w / 2 + ns.w / 2 : -(s.w / 2 + ns.w / 2));
          y = near.y;
        } else if (near.vertical && EW.Input.wallVertical) {
          y = near.y + (y >= near.y ? s.h / 2 + ns.h / 2 : -(s.h / 2 + ns.h / 2));
          x = near.x;
        }
      }
    }
    return { kind: kind, x: EW.clamp(x, 30, CFG.W - 30), y: EW.clamp(y, 70, CFG.H - 30), vertical: EW.Input.wallVertical };
  };

  EW.spotValid = function (game, spot) {
    const p = game.player;
    if (spot.kind === 'signal') {
      if (game.clock.night < 3 || game.clock.phase === 'day') return { ok: false, why: 'Signal fire is for night 3' };
      if (game.buildings.some((b) => b.kind === 'signal')) return { ok: false, why: 'Only one signal fire' };
    }
    if (EW.dist(spot.x, spot.y, p.x, p.y) > CFG.BUILD.range) return { ok: false, why: 'Too far — build near yourself' };
    if (EW.inPond(game.world, spot.x, spot.y, 6)) return { ok: false, why: 'Too wet to build here' };
    const size = EW.buildingSize(spot);
    for (let i = 0; i < game.buildings.length; i++) {
      const b = game.buildings[i], bs = EW.buildingSize(b);
      if (Math.abs(spot.x - b.x) < (size.w + bs.w) / 2 - 2 && Math.abs(spot.y - b.y) < (size.h + bs.h) / 2 - 2) {
        return { ok: false, why: 'No room here' };
      }
    }
    const nodes = EW.allNodes(game.world);
    for (let i = 0; i < nodes.length; i++) {
      if (EW.dist(spot.x, spot.y, nodes[i].x, nodes[i].y) < size.w / 2 + nodes[i].r * 0.7) {
        return { ok: false, why: 'Blocked by nature' };
      }
    }
    if (!EW.canAfford(game, spot.kind)) return { ok: false, why: 'Not enough resources' };
    return { ok: true, why: '' };
  };

  EW.tryBuild = function (game) {
    const spot = EW.ghostSpot(game);
    const check = EW.spotValid(game, spot);
    if (!check.ok) { game.toast = check.why; return null; }
    EW.payCost(game, spot.kind);
    const b = EW.createBuilding(spot.kind, spot.x, spot.y, spot.vertical);
    b.born = game.time;
    game.buildings.push(b);
    EW.Sound.build();
    game.fx.push({ kind: 'poof', x: spot.x, y: spot.y, t: 0 });
    game.toast = EW.BUILD_LABEL[spot.kind] + ' built';
    if (spot.kind === 'campfire' || spot.kind === 'signal') EW.Sound.fireLit();
    if (spot.kind === 'signal') game.signalLit = true;
    return b;
  };

  EW.nearestBuilding = function (game, x, y, range) {
    let best = null, bestD = range;
    game.buildings.forEach((b) => {
      const d = EW.dist(x, y, b.x, b.y);
      if (d < bestD) { bestD = d; best = b; }
    });
    return best;
  };

  EW.nearestFire = function (game, x, y, range) {
    let best = null, bestD = range;
    game.buildings.forEach((b) => {
      if (b.kind !== 'campfire' && b.kind !== 'signal') return;
      const d = EW.dist(x, y, b.x, b.y);
      if (d < bestD) { bestD = d; best = b; }
    });
    return best;
  };

  EW.nearestLitFire = function (game, x, y, range) {
    let best = null, bestD = range;
    game.buildings.forEach((b) => {
      if ((b.kind !== 'campfire' && b.kind !== 'signal') || !b.lit) return;
      const d = EW.dist(x, y, b.x, b.y);
      if (d < bestD) { bestD = d; best = b; }
    });
    return best;
  };

  EW.inShelter = function (game, x, y) {
    return game.buildings.some((b) => {
      if (b.kind !== 'shelter') return false;
      const s = EW.buildingSize(b);
      return Math.abs(x - b.x) < s.w / 2 && Math.abs(y - b.y) < s.h / 2;
    });
  };

  EW.wallNear = function (game, x, y, range) {
    let best = null, bestD = range;
    game.buildings.forEach((b) => {
      if (b.kind !== 'wall') return;
      const d = EW.dist(x, y, b.x, b.y);
      if (d < bestD) { bestD = d; best = b; }
    });
    return best;
  };

  EW.removeBuilding = function (game, b) {
    const i = game.buildings.indexOf(b);
    if (i >= 0) game.buildings.splice(i, 1);
  };

  EW.demolishNearest = function (game) {
    const p = game.player;
    const b = EW.nearestBuilding(game, p.x, p.y, 80);
    if (!b) { game.toast = 'Nothing to demolish nearby'; return false; }
    const c = CFG.COSTS[b.kind];
    game.player.inv.wood += Math.floor(c.wood * CFG.BUILD.demolishRefund);
    game.player.inv.stone += Math.floor(c.stone * CFG.BUILD.demolishRefund);
    EW.removeBuilding(game, b);
    EW.Sound.build();
    game.fx.push({ kind: 'poof', x: b.x, y: b.y, t: 0 });
    game.toast = EW.BUILD_LABEL[b.kind] + ' demolished (half refunded)';
    return true;
  };

  // Per-frame building upkeep: fuel burn, trap triggers, broken cleanup.
  EW.tickBuildings = function (game, dt) {
    const clock = game.clock;
    game.buildings.forEach((b) => {
      if ((b.kind === 'campfire' || b.kind === 'signal') && b.lit) {
        b.fuel -= dt * EW.fuelBurn(clock);
        if (b.fuel <= 0) { b.fuel = 0; b.lit = false; game.toast = b.kind === 'campfire' ? 'The campfire went out — feed it wood' : 'The signal fire died'; }
      }
    });
    // Wolves stepping on traps take damage and are scared off.
    game.wolves.forEach((w) => {
      if (w.state === 'gone') return;
      game.buildings.forEach((b) => {
        if (b.kind !== 'trap') return;
        if (EW.dist(w.x, w.y, b.x, b.y) < 30) {
          w.hp -= CFG.TRAP.damage;
          w.hurtT = 0.4; w.state = 'flee'; w.fleeT = 2;
          b.durability -= CFG.TRAP.wear;
          EW.Sound.trap();
          game.fx.push({ kind: 'float', x: w.x, y: w.y - 18, text: '-' + CFG.TRAP.damage, t: 0 });
          if (w.hp <= 0) { w.state = 'gone'; EW.Sound.wolfDie(); }
          if (b.durability <= 0) EW.removeBuilding(game, b);
        }
      });
    });
  };

  // Shared collision test: terrain, nodes, buildings (walls/shelter/chest block).
  EW.blockedAt = function (game, x, y, r) {
    if (EW.terrainBlocked(game.world, x, y, r)) return true;
    for (let i = 0; i < game.buildings.length; i++) {
      const b = game.buildings[i];
      if (b.kind !== 'wall' && b.kind !== 'shelter' && b.kind !== 'chest') continue;
      const s = EW.buildingSize(b);
      if (Math.abs(x - b.x) < s.w / 2 + r - 4 && Math.abs(y - b.y) < s.h / 2 + r - 4) return true;
    }
    return false;
  };
})(window.EW = window.EW || {});
