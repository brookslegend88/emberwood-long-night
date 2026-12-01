// EMBERWOOD: The Long Night — the survivor: movement, gathering, eating, stats.
// The starvation exploit fix lives here: fire heals health and warmth ONLY while hunger > 0.
(function (EW) {
  const CFG = EW.CFG;

  EW.createPlayer = function (world) {
    return {
      x: world.camp.x, y: world.camp.y + 40, r: CFG.PLAYER.radius,
      hp: 100, hunger: 100, warmth: 100,
      inv: { wood: 0, stone: 0, berry: 0 },
      face: 1, moving: false, walkT: 0, swingT: 0, swingCd: 0,
      gatherCd: 0, shiver: 0, lastDamage: 0,
    };
  };

  EW.caps = function (game) {
    const chests = game.buildings.filter((b) => b.kind === 'chest').length;
    return {
      wood: CFG.CAPS.wood + chests * CFG.CHEST_BONUS.wood,
      stone: CFG.CAPS.stone + chests * CFG.CHEST_BONUS.stone,
      berry: CFG.CAPS.berry + chests * CFG.CHEST_BONUS.berry,
    };
  };

  EW.addResource = function (game, kind, n) {
    const caps = EW.caps(game);
    const p = game.player;
    const room = caps[kind] - p.inv[kind];
    const got = Math.min(n, Math.max(0, room));
    p.inv[kind] += got;
    return got;
  };

  EW.movePlayer = function (game, dt) {
    const p = game.player;
    const v = EW.Input.moveVec();
    p.moving = v.x !== 0 || v.y !== 0;
    if (p.moving) {
      p.walkT += dt * 10;
      p.face = v.x !== 0 ? (v.x > 0 ? 1 : -1) : p.face;
      const sp = CFG.PLAYER.speed * dt;
      const nx = p.x + v.x * sp, ny = p.y + v.y * sp;
      // Axis-separated collision so the player slides along obstacles.
      if (!EW.blockedAt(game, nx, p.y, p.r)) p.x = nx;
      if (!EW.blockedAt(game, p.x, ny, p.r)) p.y = ny;
      p.x = EW.clamp(p.x, 16, CFG.W - 16);
      p.y = EW.clamp(p.y, 56, CFG.H - 16);
    }
    if (p.swingCd > 0) p.swingCd -= dt;
    if (p.swingT > 0) p.swingT -= dt;
    if (p.gatherCd > 0) p.gatherCd -= dt;
  };

  // Gather / feed fire / repair share the E key. Repair beats feeding, feeding beats gathering.
  EW.contextAction = function (game) {
    const p = game.player;
    if (p.gatherCd > 0) return null;
    const b = EW.nearestBuilding(game, p.x, p.y, 70);
    if (b && b.kind !== 'campfire' && b.kind !== 'signal' && b.durability < EW.CFG.DURABILITY[b.kind]) {
      return { type: 'repair', building: b };
    }
    const fire = EW.nearestFire(game, p.x, p.y, 70);
    if (fire) return { type: 'feed', building: fire };
    const node = EW.nodeAt(game.world, p.x, p.y, CFG.GATHER.range);
    if (node) return { type: 'gather', node: node };
    return null;
  };

  EW.doContextAction = function (game) {
    const p = game.player;
    const act = EW.contextAction(game);
    if (!act) return null;
    p.gatherCd = CFG.GATHER.cooldown;
    if (act.type === 'repair') {
      if (p.inv.wood < CFG.BUILD.repairWood) { game.toast = 'Need 1 wood to repair'; return act; }
      p.inv.wood -= CFG.BUILD.repairWood;
      act.building.durability = Math.min(EW.CFG.DURABILITY[act.building.kind], act.building.durability + CFG.BUILD.repairAmount);
      game.toast = 'Repaired +' + CFG.BUILD.repairAmount;
      EW.Sound.build();
      game.fx.push({ kind: 'poof', x: act.building.x, y: act.building.y, t: 0 });
      return act;
    }
    if (act.type === 'feed') {
      if (p.inv.wood < 1) { game.toast = 'Need wood to feed the fire'; return act; }
      p.inv.wood -= 1;
      act.building.fuel = Math.min(240, act.building.fuel + CFG.FIRE.feedSeconds);
      act.building.lit = true;
      game.toast = 'Fire fed +' + CFG.FIRE.feedSeconds + 's';
      EW.Sound.fireLit();
      return act;
    }
    // gather
    const node = act.node;
    const kind = node.kind === 'tree' ? 'wood' : node.kind === 'rock' ? 'stone' : 'berry';
    const got = EW.addResource(game, kind, 1);
    if (got > 0) {
      node.amount -= 1;
      game.fx.push({ kind: 'float', x: node.x, y: node.y - 14, text: '+1 ' + kind, t: 0 });
      EW.Sound.gather();
    } else {
      game.toast = 'Pockets full — build a chest';
    }
    return act;
  };

  EW.eatBerry = function (game) {
    const p = game.player;
    if (p.inv.berry <= 0) { game.toast = 'No berries — gather from bushes'; return false; }
    p.inv.berry -= 1;
    p.hunger = Math.min(100, p.hunger + CFG.BERRY_FOOD);
    EW.Sound.eat();
    game.fx.push({ kind: 'float', x: p.x, y: p.y - 22, text: '+' + CFG.BERRY_FOOD + ' food', t: 0 });
    return true;
  };

  EW.swingStick = function (game) {
    const p = game.player;
    if (p.swingCd > 0) return false;
    p.swingCd = 0.45; p.swingT = 0.28;
    EW.Sound.swing();
    const range = CFG.WOLF.swingRange;
    let hitAny = false;
    game.wolves.forEach((w) => {
      if (w.state === 'gone') return;
      if (EW.dist(p.x, p.y, w.x, w.y) < range + 18) {
        const dx = w.x - p.x, dy = w.y - p.y;
        const d = Math.max(1, Math.sqrt(dx * dx + dy * dy));
        w.x += (dx / d) * CFG.WOLF.knockback;
        w.y += (dy / d) * CFG.WOLF.knockback;
        w.hp -= CFG.WOLF.swingDmg;
        w.hurtT = 0.4; w.state = 'flee'; w.fleeT = 1.2;
        hitAny = true;
        game.fx.push({ kind: 'float', x: w.x, y: w.y - 18, text: '-' + CFG.WOLF.swingDmg, t: 0 });
        if (w.hp <= 0) { w.state = 'gone'; EW.Sound.wolfDie(); game.fx.push({ kind: 'poof', x: w.x, y: w.y, t: 0 }); }
      }
    });
    if (hitAny) EW.Sound.hit();
    return hitAny;
  };

  // Hunger, warmth and health. Fire warmth/healing apply ONLY while hunger > 0
  // (the starvation fix: a starving player by the fire still loses health).
  EW.tickStats = function (game, dt) {
    const p = game.player;
    const clock = game.clock;
    p.hunger = Math.max(0, p.hunger - CFG.HUNGER_DRAIN * dt);
    if (p.hunger <= 0) p.hp -= CFG.STARVE_DPS * dt;

    let warmRate = 0;
    if (EW.isNight(clock)) {
      warmRate -= CFG.WARMTH.nightDrain;
      if (clock.weather === 'rain') warmRate -= CFG.WARMTH.rainExtra;
      if (clock.weather === 'snow') warmRate -= (CFG.WARMTH.snowDrain - CFG.WARMTH.nightDrain);
    } else {
      warmRate += CFG.WARMTH.dayRegen;
    }
    const nearFire = EW.nearestLitFire(game, p.x, p.y, CFG.FIRE.lightRadius);
    const inShelter = EW.inShelter(game, p.x, p.y);
    if (nearFire && p.hunger > 0) warmRate += CFG.WARMTH.fireRate;
    if (inShelter) {
      warmRate += CFG.WARMTH.shelterRate;
      if (clock.weather === 'rain') warmRate += CFG.WARMTH.rainExtra; // shelter blocks the rain penalty
    }
    p.warmth = EW.clamp(p.warmth + warmRate * dt, 0, 100);
    if (p.warmth <= 0) p.hp -= CFG.WARMTH.coldDps * dt;
    if (nearFire && p.hunger > 0 && p.hp < 100) p.hp = Math.min(100, p.hp + CFG.FIRE.healRate * dt);
    p.hp = EW.clamp(p.hp, 0, 100);
    p.shiver = p.warmth < 30 ? 1 : 0;
  };
})(window.EW = window.EW || {});
