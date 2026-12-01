// EMBERWOOD: The Long Night — wolves: stalk, telegraph, lunge, bite, flee.
(function (EW) {
  const CFG = EW.CFG;

  EW.createWolf = function (game, index, night) {
    const rng = EW.makeRng(game.seed * 31 + index * 7 + night * 13 + 5);
    const angle = rng() * Math.PI * 2;
    const r = 420 + rng() * 120;
    return {
      x: EW.clamp(640 + Math.cos(angle) * r, 40, CFG.W - 40),
      y: EW.clamp(360 + Math.sin(angle) * r * 0.6, 70, CFG.H - 40),
      r: 13, hp: CFG.WOLF.hp, state: 'lurk', stateT: 0,
      windupT: 0, biteCd: 0, fleeT: 0, hurtT: 0, chewCd: 0,
      vx: 0, vy: 0, face: -1, night: night, seed: rng() * 10,
    };
  };

  EW.wolfCountForNight = function (night) { return night; }; // 1, 2, then 3 wolves

  EW.spawnNightWolves = function (game, night) {
    const n = EW.wolfCountForNight(night);
    for (let i = game.wolves.length; i < n; i++) game.wolves.push(EW.createWolf(game, i, night));
  };

  EW.updateWolf = function (game, w, dt) {
    const p = game.player;
    const clock = game.clock;
    if (w.state === 'gone') return;
    if (w.hurtT > 0) w.hurtT -= dt;
    if (w.biteCd > 0) w.biteCd -= dt;
    if (w.chewCd > 0) w.chewCd -= dt;
    w.stateT += dt;

    const d = EW.dist(w.x, w.y, p.x, p.y);
    const speed = w.night >= 3 ? CFG.WOLF.speedNight3 : CFG.WOLF.speed;
    const fireR = w.night >= 3 ? CFG.WOLF.desperateRadius : CFG.WOLF.fireRadius;
    const litFire = EW.nearestLitFire(game, w.x, w.y, 9999);
    const inFirelight = litFire && EW.dist(w.x, w.y, litFire.x, litFire.y) < fireR + 20;

    // Dawn sends every wolf home.
    if (clock.phase === 'dawn' && w.state !== 'flee') { w.state = 'flee'; w.fleeT = 3; }

    if (w.state === 'lurk') {
      // Circle the edge while it is still light out.
      if (clock.phase === 'night') { w.state = 'stalk'; w.stateT = 0; }
      else {
        const cx = 640, cy = 360;
        const a = Math.atan2(w.y - cy, w.x - cx) + dt * 0.15;
        w.x = EW.clamp(cx + Math.cos(a) * 430, 40, CFG.W - 40);
        w.y = EW.clamp(cy + Math.sin(a) * 260, 70, CFG.H - 40);
      }
      return;
    }

    if (w.state === 'flee') {
      w.fleeT -= dt;
      const cx = 640, cy = 360;
      const dx = w.x - cx, dy = w.y - cy, len = Math.max(1, Math.sqrt(dx * dx + dy * dy));
      EW.moveWolf(game, w, (dx / len) * speed * 1.1 * dt, (dy / len) * speed * 1.1 * dt);
      if (w.fleeT <= 0) {
        if (clock.phase === 'night') { w.state = 'stalk'; w.stateT = 0; }
        else if (EW.dist(w.x, w.y, cx, cy) > 400) { w.state = 'lurk'; w.stateT = 0; }
        else w.fleeT = 0.5;
      }
      return;
    }

    if (w.state === 'windup') {
      // The telegraph: crouched, eyes flaring, red ring. Then lunge.
      w.windupT -= dt;
      if (w.windupT <= 0) {
        w.state = 'lunge'; w.stateT = 0;
        const dx = p.x - w.x, dy = p.y - w.y, len = Math.max(1, Math.sqrt(dx * dx + dy * dy));
        w.vx = (dx / len) * CFG.WOLF.lungeSpeed; w.vy = (dy / len) * CFG.WOLF.lungeSpeed;
      }
      return;
    }

    if (w.state === 'lunge') {
      EW.moveWolf(game, w, w.vx * dt, w.vy * dt);
      if (EW.dist(w.x, w.y, p.x, p.y) < p.r + w.r + 4) {
        if (w.biteCd <= 0) {
          p.hp = Math.max(0, p.hp - CFG.WOLF.bite);
          p.lastDamage = game.time;
          w.biteCd = CFG.WOLF.biteCooldown;
          EW.Sound.bite();
          game.fx.push({ kind: 'float', x: p.x, y: p.y - 24, text: '-' + CFG.WOLF.bite, t: 0 });
        }
        w.state = 'stalk'; w.stateT = 0;
      } else if (w.stateT > 0.9) { w.state = 'stalk'; w.stateT = 0; }
      return;
    }

    // stalk: close in, but never walk into firelight unless desperate (night 3).
    if (d < 150 && w.biteCd <= 0 && !inFirelight) {
      w.state = 'windup'; w.windupT = CFG.WOLF.telegraph; w.stateT = 0;
      EW.Sound.growl();
      return;
    }
    if (d > 90) {
      let tx = p.x, ty = p.y;
      if (litFire) {
        const fd = EW.dist(tx, ty, litFire.x, litFire.y);
        if (fd < fireR) {
          // Aim for the edge of the firelight instead of through it.
          const a = Math.atan2(ty - litFire.y, tx - litFire.x);
          tx = litFire.x + Math.cos(a) * (fireR + 30);
          ty = litFire.y + Math.sin(a) * (fireR + 30);
        }
      }
      const dx = tx - w.x, dy = ty - w.y, len = Math.max(1, Math.sqrt(dx * dx + dy * dy));
      const step = Math.min(len, speed * dt);
      const mx = (dx / len) * step, my = (dy / len) * step;
      if (!EW.moveWolf(game, w, mx, my)) {
        // Blocked: chew the wall in the way, or sidestep around the obstacle.
        const wall = EW.wallNear(game, w.x + mx, w.y + my, 26);
        if (wall && w.chewCd <= 0) {
          wall.durability -= CFG.WOLF.chewDmg;
          w.chewCd = CFG.WOLF.chewCooldown;
          EW.Sound.hit();
          game.fx.push({ kind: 'float', x: wall.x, y: wall.y - 16, text: 'crack', t: 0 });
          if (wall.durability <= 0) EW.removeBuilding(game, wall);
        } else {
          EW.moveWolf(game, w, -my * 0.9, mx * 0.9);
        }
      }
      w.face = dx >= 0 ? 1 : -1;
    }
  };

  // Move a wolf with terrain/building collision. Returns false when blocked.
  EW.moveWolf = function (game, w, mx, my) {
    const nx = w.x + mx, ny = w.y + my;
    if (EW.blockedAt(game, nx, w.y, w.r)) return false;
    if (EW.blockedAt(game, w.x, ny, w.r)) return false;
    w.x = EW.clamp(nx, 20, CFG.W - 20);
    w.y = EW.clamp(ny, 60, CFG.H - 20);
    return true;
  };
})(window.EW = window.EW || {});
