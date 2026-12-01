// EMBERWOOD: The Long Night — all drawing: terrain, night light, weather, HUD.
// Procedural Canvas only: no images, no fonts beyond the system sans-serif.
(function (EW) {
  const CFG = EW.CFG;

  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function bar(ctx, x, y, w, h, frac, fill, bg) {
    ctx.fillStyle = bg || 'rgba(0,0,0,0.55)';
    rr(ctx, x, y, w, h, h / 2); ctx.fill();
    if (frac > 0) {
      ctx.fillStyle = fill;
      rr(ctx, x + 1.5, y + 1.5, Math.max(h - 3, (w - 3) * frac), h - 3, (h - 3) / 2); ctx.fill();
    }
  }

  // ---- terrain ----
  function drawTerrain(ctx, game, t) {
    const world = game.world;
    // Grass base with a soft vertical gradient.
    const g = ctx.createLinearGradient(0, 0, 0, CFG.H);
    g.addColorStop(0, '#4a7a3d'); g.addColorStop(0.55, '#3f6d35'); g.addColorStop(1, '#35592e');
    ctx.fillStyle = g; ctx.fillRect(0, 0, CFG.W, CFG.H);
    // Dirt patches.
    world.dirt.forEach((d) => {
      ctx.fillStyle = 'rgba(96,74,48,0.5)';
      ctx.beginPath(); ctx.ellipse(d.x, d.y, d.rx, d.ry, 0, 0, 6.29); ctx.fill();
    });
    // Moss.
    world.moss.forEach((m) => {
      ctx.fillStyle = 'rgba(38,94,44,0.55)';
      ctx.beginPath(); ctx.ellipse(m.x, m.y, m.rx, m.ry, 0, 0, 6.29); ctx.fill();
    });
    // Fallen leaves.
    world.leaves.forEach((l) => {
      ctx.fillStyle = l.hue < 0.33 ? 'rgba(176,116,44,0.7)' : l.hue < 0.66 ? 'rgba(150,90,40,0.65)' : 'rgba(120,90,50,0.6)';
      ctx.beginPath(); ctx.ellipse(l.x, l.y, l.r, l.r * 0.55, l.rot, 0, 6.29); ctx.fill();
    });
    // Grass tufts.
    ctx.strokeStyle = 'rgba(120,170,80,0.8)'; ctx.lineWidth = 1.4;
    world.grassTufts.forEach((tu) => {
      ctx.beginPath();
      ctx.moveTo(tu.x, tu.y);
      ctx.lineTo(tu.x + tu.lean, tu.y - tu.h);
      ctx.stroke();
    });
    // Pond with animated ripples.
    const p = world.pond;
    ctx.fillStyle = '#2c5a78';
    ctx.beginPath(); ctx.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#3a7396';
    ctx.beginPath(); ctx.ellipse(p.x, p.y - 4, p.rx - 12, p.ry - 10, 0, 0, 6.29); ctx.fill();
    ctx.strokeStyle = 'rgba(190,225,245,0.5)'; ctx.lineWidth = 1.6;
    for (let i = 0; i < 3; i++) {
      const ph = (t * 0.35 + i * 0.33) % 1;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.rx * (0.25 + ph * 0.65), p.ry * (0.25 + ph * 0.65), 0, 0, 6.29);
      ctx.globalAlpha = 0.5 * (1 - ph);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    // Wet sheen after rain.
    if (game.clock.weather === 'rain') {
      ctx.fillStyle = 'rgba(40,70,110,0.12)';
      ctx.fillRect(0, 0, CFG.W, CFG.H);
    }
    // Snow dusting on the ground.
    if (game.clock.weather === 'snow') {
      ctx.fillStyle = 'rgba(235,240,248,0.22)';
      ctx.fillRect(0, 0, CFG.W, CFG.H);
    }
  }

  function drawTree(ctx, tr, t) {
    const sway = Math.sin(t * 0.7 + tr.sway) * 2;
    // Ground shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(tr.x, tr.y + tr.r * 0.7, tr.r * 1.15, tr.r * 0.4, 0, 0, 6.29); ctx.fill();
    // Trunk.
    ctx.fillStyle = '#5d4126';
    ctx.fillRect(tr.x - 4, tr.y - 6, 8, tr.r * 0.9);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(tr.x + 1, tr.y - 6, 3, tr.r * 0.9);
    // Layered canopy.
    const layers = [
      { dy: -tr.r * 1.15, r: tr.r * 1.05, c: '#2c5a2a' },
      { dy: -tr.r * 1.75, r: tr.r * 0.85, c: '#3a7034' },
      { dy: -tr.r * 2.25, r: tr.r * 0.6, c: '#4d8a42' },
    ];
    layers.forEach((L, i) => {
      ctx.fillStyle = L.c;
      ctx.beginPath();
      ctx.arc(tr.x + sway * (i + 1) * 0.4, tr.y + L.dy, L.r, 0, 6.29);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,220,0.10)';
      ctx.beginPath();
      ctx.arc(tr.x + sway * (i + 1) * 0.4 - L.r * 0.3, tr.y + L.dy - L.r * 0.35, L.r * 0.55, 0, 6.29);
      ctx.fill();
    });
    // Stump when depleted.
    if (tr.amount <= 0) {
      ctx.fillStyle = '#6d4c2c';
      ctx.beginPath(); ctx.ellipse(tr.x, tr.y + 2, 9, 6, 0, 0, 6.29); ctx.fill();
    }
  }

  function drawRock(ctx, r) {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(r.x, r.y + r.r * 0.55, r.r * 1.05, r.r * 0.35, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = r.tint < 0.5 ? '#7d838e' : '#8d929e';
    ctx.beginPath();
    ctx.moveTo(r.x - r.r, r.y + r.r * 0.5);
    ctx.lineTo(r.x - r.r * 0.6, r.y - r.r * 0.7);
    ctx.lineTo(r.x + r.r * 0.5, r.y - r.r * 0.9);
    ctx.lineTo(r.x + r.r, r.y + r.r * 0.4);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.moveTo(r.x - r.r * 0.6, r.y - r.r * 0.7);
    ctx.lineTo(r.x + r.r * 0.5, r.y - r.r * 0.9);
    ctx.lineTo(r.x + r.r * 0.2, r.y - r.r * 0.2);
    ctx.closePath(); ctx.fill();
  }

  function drawBush(ctx, b, t) {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath(); ctx.ellipse(b.x, b.y + b.r * 0.6, b.r * 1.05, b.r * 0.38, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#2f6b2e';
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#3f8340';
    ctx.beginPath(); ctx.arc(b.x - b.r * 0.35, b.y - b.r * 0.3, b.r * 0.6, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(b.x + b.r * 0.4, b.y - b.r * 0.2, b.r * 0.5, 0, 6.29); ctx.fill();
    if (b.amount > 0) {
      ctx.fillStyle = '#c94f6d';
      for (let i = 0; i < b.amount; i++) {
        const a = (i / Math.max(1, b.amount)) * 6.28 + b.tint;
        const bx = b.x + Math.cos(a) * b.r * 0.55, by = b.y + Math.sin(a) * b.r * 0.5 - 2;
        ctx.beginPath(); ctx.arc(bx, by, 3.2, 0, 6.29); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.beginPath(); ctx.arc(bx - 1, by - 1, 1.1, 0, 6.29); ctx.fill();
        ctx.fillStyle = '#c94f6d';
      }
    }
  }

  // ---- buildings ----
  function drawFire(ctx, b, t, big) {
    const flick = 0.85 + Math.sin(t * 9 + b.x) * 0.08 + Math.sin(t * 23 + b.y) * 0.07;
    const R = (big ? 110 : 70) * flick;
    // Glow.
    const g = ctx.createRadialGradient(b.x, b.y, 4, b.x, b.y, R);
    g.addColorStop(0, 'rgba(255,190,90,0.55)');
    g.addColorStop(0.5, 'rgba(255,130,40,0.22)');
    g.addColorStop(1, 'rgba(255,120,30,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(b.x, b.y, R, 0, 6.29); ctx.fill();
    // Stone ring.
    ctx.fillStyle = '#8d929e';
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * 6.28;
      ctx.beginPath();
      ctx.arc(b.x + Math.cos(a) * 20, b.y + Math.sin(a) * 13, 4.5, 0, 6.29);
      ctx.fill();
    }
    // Logs.
    ctx.strokeStyle = '#5d4126'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(b.x - 13, b.y + 8); ctx.lineTo(b.x + 13, b.y - 6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(b.x + 13, b.y + 8); ctx.lineTo(b.x - 13, b.y - 6); ctx.stroke();
    // Flame: layered teardrops.
    const fh = (big ? 46 : 30) * flick;
    const flame = (h, w, c) => {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.moveTo(b.x, b.y + 6 - h);
      ctx.quadraticCurveTo(b.x + w, b.y - h * 0.2, b.x, b.y + 8);
      ctx.quadraticCurveTo(b.x - w, b.y - h * 0.2, b.x, b.y + 6 - h);
      ctx.fill();
    };
    flame(fh, big ? 15 : 10, '#e85d1f');
    flame(fh * 0.68, big ? 10 : 7, '#f5a623');
    flame(fh * 0.4, big ? 6 : 4, '#ffe08a');
    // Smoke.
    ctx.fillStyle = 'rgba(200,200,200,0.20)';
    for (let i = 0; i < 3; i++) {
      const ph = (t * 0.25 + i / 3) % 1;
      const sx = b.x + Math.sin(t + i * 2) * 6 + ph * 14;
      const sy = b.y - 20 - ph * 46;
      ctx.globalAlpha = 0.22 * (1 - ph);
      ctx.beginPath(); ctx.arc(sx, sy, 5 + ph * 9, 0, 6.29); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Embers.
    ctx.fillStyle = '#ffb347';
    for (let i = 0; i < 5; i++) {
      const ph = (t * 0.6 + i * 0.2) % 1;
      const ex = b.x + Math.sin(i * 7 + t * 2) * 10 + ph * 8;
      const ey = b.y - 8 - ph * 60;
      ctx.globalAlpha = 1 - ph;
      ctx.fillRect(ex, ey, 2, 2);
    }
    ctx.globalAlpha = 1;
  }

  function drawBuilding(ctx, game, b, t) {
    const s = EW.buildingSize(b);
    if (b.kind === 'campfire' || b.kind === 'signal') {
      if (b.lit) drawFire(ctx, b, t, b.kind === 'signal');
      else {
        ctx.fillStyle = '#3a3a3a';
        ctx.beginPath(); ctx.arc(b.x, b.y, 14, 0, 6.29); ctx.fill();
        ctx.strokeStyle = '#5d4126'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(b.x - 12, b.y + 7); ctx.lineTo(b.x + 12, b.y - 5); ctx.stroke();
      }
      if (b.kind === 'signal' && b.lit) {
        ctx.fillStyle = 'rgba(255,220,140,0.9)';
        ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('SIGNAL', b.x, b.y - 52);
      }
      return;
    }
    if (b.kind === 'wall') {
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(b.x - s.w / 2 + 3, b.y - s.h / 2 + 4, s.w, s.h);
      ctx.fillStyle = '#8a6a3e';
      rr(ctx, b.x - s.w / 2, b.y - s.h / 2, s.w, s.h, 4); ctx.fill();
      ctx.strokeStyle = 'rgba(60,40,16,0.8)'; ctx.lineWidth = 1.5;
      if (b.vertical) {
        for (let i = -1; i <= 1; i++) {
          ctx.beginPath(); ctx.moveTo(b.x - 6 + i * 6, b.y - s.h / 2 + 3); ctx.lineTo(b.x - 6 + i * 6, b.y + s.h / 2 - 3); ctx.stroke();
        }
      } else {
        for (let i = -1; i <= 1; i++) {
          ctx.beginPath(); ctx.moveTo(b.x - s.w / 2 + 3, b.y - 5 + i * 5); ctx.lineTo(b.x + s.w / 2 - 3, b.y - 5 + i * 5); ctx.stroke();
        }
      }
      // Cracks when worn.
      if (b.durability < EW.CFG.DURABILITY.wall * 0.5) {
        ctx.strokeStyle = 'rgba(30,20,8,0.9)'; ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(b.x - s.w / 4, b.y - s.h / 2 + 2);
        ctx.lineTo(b.x, b.y);
        ctx.lineTo(b.x + s.w / 5, b.y + s.h / 2 - 2);
        ctx.stroke();
      }
      return;
    }
    if (b.kind === 'shelter') {
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath(); ctx.ellipse(b.x, b.y + 26, 52, 10, 0, 0, 6.29); ctx.fill();
      // Posts.
      ctx.strokeStyle = '#5d4126'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      [[-40, -18], [40, -18], [-40, 22], [40, 22]].forEach((pt) => {
        ctx.beginPath(); ctx.moveTo(b.x + pt[0], b.y + 26); ctx.lineTo(b.x + pt[0], b.y + pt[1]); ctx.stroke();
      });
      // Slanted thatch roof.
      ctx.fillStyle = '#a87c3f';
      ctx.beginPath();
      ctx.moveTo(b.x - 50, b.y - 14); ctx.lineTo(b.x + 50, b.y - 24); ctx.lineTo(b.x + 50, b.y - 10); ctx.lineTo(b.x - 50, b.y + 0);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(70,50,20,0.7)'; ctx.lineWidth = 1.5;
      for (let i = -4; i <= 4; i++) {
        ctx.beginPath(); ctx.moveTo(b.x + i * 11, b.y - 17 - i * 1.1); ctx.lineTo(b.x + i * 11, b.y - 5 - i * 1.1); ctx.stroke();
      }
      // Bedroll.
      ctx.fillStyle = '#7a4a3a';
      rr(ctx, b.x - 24, b.y + 12, 48, 12, 6); ctx.fill();
      return;
    }
    if (b.kind === 'trap') {
      ctx.fillStyle = '#6d4c2c';
      ctx.beginPath(); ctx.ellipse(b.x, b.y, 20, 12, 0, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#c8ccd4';
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(b.x + i * 7 - 3, b.y + 8);
        ctx.lineTo(b.x + i * 7, b.y - 12 - Math.abs(i) * -2);
        ctx.lineTo(b.x + i * 7 + 3, b.y + 8);
        ctx.closePath(); ctx.fill();
      }
      return;
    }
    // chest
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(b.x - 20, b.y - 12, 42, 28);
    ctx.fillStyle = '#7a5a30';
    rr(ctx, b.x - 22, b.y - 16, 44, 30, 4); ctx.fill();
    ctx.fillStyle = '#9a7a44';
    rr(ctx, b.x - 22, b.y - 16, 44, 12, 4); ctx.fill();
    ctx.fillStyle = '#d8b25a';
    ctx.fillRect(b.x - 3, b.y - 8, 6, 8);
  }

  function drawGhost(ctx, game) {
    if (game.state !== 'playing') return;
    const spot = EW.ghostSpot(game);
    const check = EW.spotValid(game, spot);
    const s = EW.buildingSize(spot);
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = check.ok ? '#7fd67f' : '#e05a5a';
    if (spot.kind === 'wall') rr(ctx, spot.x - s.w / 2, spot.y - s.h / 2, s.w, s.h, 4);
    else { ctx.beginPath(); ctx.arc(spot.x, spot.y, Math.max(s.w, s.h) / 2, 0, 6.29); }
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = check.ok ? '#a8e6a8' : '#f0a0a0';
    ctx.setLineDash([5, 4]); ctx.lineWidth = 1.5;
    if (spot.kind === 'wall') rr(ctx, spot.x - s.w / 2, spot.y - s.h / 2, s.w, s.h, 4);
    else { ctx.beginPath(); ctx.arc(spot.x, spot.y, Math.max(s.w, s.h) / 2, 0, 6.29); }
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // ---- creatures ----
  function drawPlayer(ctx, game, t) {
    const p = game.player;
    const bob = p.moving ? Math.sin(p.walkT) * 2 : 0;
    const shiverX = p.shiver ? Math.sin(t * 22) * 1.2 : 0;
    const x = p.x + shiverX, y = p.y + bob * 0.3;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(p.x, p.y + 14, 13, 5, 0, 0, 6.29); ctx.fill();
    // Cloak body.
    ctx.fillStyle = '#4a5d3a';
    ctx.beginPath();
    ctx.moveTo(x - 11, y + 13);
    ctx.quadraticCurveTo(x - 13, y - 6, x, y - 12);
    ctx.quadraticCurveTo(x + 13, y - 6, x + 11, y + 13);
    ctx.closePath(); ctx.fill();
    // Hood + face.
    ctx.fillStyle = '#3a4a2e';
    ctx.beginPath(); ctx.arc(x, y - 12, 8.5, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#e8c39a';
    ctx.beginPath(); ctx.arc(x + p.face * 2.5, y - 11, 5, 0, 6.29); ctx.fill();
    // Eyes.
    ctx.fillStyle = '#222';
    ctx.beginPath(); ctx.arc(x + p.face * 4, y - 12, 1.1, 0, 6.29); ctx.fill();
    // Swing swoosh.
    if (p.swingT > 0) {
      const a = (1 - p.swingT / 0.28) * 2.2 - 0.6;
      ctx.strokeStyle = 'rgba(255,240,200,0.85)'; ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y - 4, 26, a, a + 1.1);
      ctx.stroke();
      ctx.strokeStyle = '#7a5a30'; ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x + p.face * 8, y + 2);
      ctx.lineTo(x + p.face * 8 + Math.cos(a + 0.5) * 22, y - 4 + Math.sin(a + 0.5) * 22);
      ctx.stroke();
    }
  }

  function drawWolf(ctx, game, w, t) {
    if (w.state === 'gone') return;
    const crouch = w.state === 'windup' ? 5 : 0;
    const stretch = w.state === 'lunge' ? 1.25 : 1;
    const bob = w.state === 'stalk' ? Math.sin(t * 6 + w.seed) * 1.5 : 0;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(w.x, w.y + 10, 16, 5, 0, 0, 6.29); ctx.fill();
    ctx.save();
    ctx.translate(w.x, w.y + crouch + bob * 0.3);
    ctx.scale(w.face * stretch, 1);
    if (w.hurtT > 0) ctx.globalAlpha = 0.6;
    // Tail.
    ctx.strokeStyle = '#5a5a62'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-16, -2); ctx.quadraticCurveTo(-26, -8, -24, -14); ctx.stroke();
    // Body.
    ctx.fillStyle = '#6e6e78';
    ctx.beginPath(); ctx.ellipse(0, 0, 18, 9, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#82828e';
    ctx.beginPath(); ctx.ellipse(-2, -4, 13, 6, 0, 0, 6.29); ctx.fill();
    // Head.
    ctx.fillStyle = '#6e6e78';
    ctx.beginPath(); ctx.arc(15, -6, 8, 0, 6.29); ctx.fill();
    // Ears.
    ctx.beginPath(); ctx.moveTo(10, -12); ctx.lineTo(12, -19); ctx.lineTo(16, -12); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(16, -13); ctx.lineTo(19, -19); ctx.lineTo(22, -11); ctx.closePath(); ctx.fill();
    // Snout.
    ctx.fillStyle = '#5a5a62';
    ctx.beginPath(); ctx.ellipse(22, -4, 5, 3.5, 0, 0, 6.29); ctx.fill();
    // Eye: red and flaring during the telegraph.
    const telegraph = w.state === 'windup';
    ctx.fillStyle = telegraph ? '#ff2a1a' : '#e8b13a';
    ctx.beginPath(); ctx.arc(16, -8, telegraph ? 2.6 : 1.8, 0, 6.29); ctx.fill();
    // Legs.
    ctx.strokeStyle = '#5a5a62'; ctx.lineWidth = 3.5;
    const lp = Math.sin(t * 9 + w.seed) * 3;
    [[-10, 6], [-4, 7], [6, 7], [11, 6]].forEach((leg, i) => {
      ctx.beginPath();
      ctx.moveTo(leg[0], 4);
      ctx.lineTo(leg[0] + (i % 2 ? lp : -lp), 12);
      ctx.stroke();
    });
    ctx.restore();
    // Telegraph ring: pulsing red ellipse under a winding-up wolf.
    if (telegraph) {
      const pulse = 0.55 + Math.sin(t * 14) * 0.35;
      ctx.strokeStyle = 'rgba(255,42,26,' + pulse.toFixed(2) + ')';
      ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.ellipse(w.x, w.y + 12, 26, 11, 0, 0, 6.29); ctx.stroke();
    }
  }

  // ---- weather & night ----
  function drawNight(ctx, game, t) {
    const dark = EW.darkness(game.clock);
    if (dark <= 0.02) return;
    // Stars.
    if (dark > 0.35) {
      for (let i = 0; i < 70; i++) {
        const sx = (i * 173 + 41) % CFG.W, sy = (i * 97 + 13) % 300;
        ctx.globalAlpha = (0.3 + 0.5 * Math.abs(Math.sin(t * 0.8 + i))) * dark;
        ctx.fillStyle = '#fff';
        ctx.fillRect(sx, sy, 1.6, 1.6);
      }
      ctx.globalAlpha = 1;
    }
    // Moon with halo.
    const mx = 1090, my = 84;
    const halo = ctx.createRadialGradient(mx, my, 8, mx, my, 70);
    halo.addColorStop(0, 'rgba(240,240,220,0.35)');
    halo.addColorStop(1, 'rgba(240,240,220,0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(mx, my, 70, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#efeed8';
    ctx.beginPath(); ctx.arc(mx, my, 26, 0, 6.29); ctx.fill();
    ctx.fillStyle = 'rgba(180,180,150,0.5)';
    ctx.beginPath(); ctx.arc(mx - 8, my - 5, 5, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(mx + 7, my + 8, 4, 0, 6.29); ctx.fill();
    // Darkness overlay.
    ctx.fillStyle = 'rgba(8,12,36,' + (dark * 0.52).toFixed(3) + ')';
    ctx.fillRect(0, 0, CFG.W, CFG.H);
    // Firelight pools (additive, so the camp reads warm in the dark).
    ctx.globalCompositeOperation = 'lighter';
    game.buildings.forEach((b) => {
      if ((b.kind !== 'campfire' && b.kind !== 'signal') || !b.lit) return;
      const R = (b.kind === 'signal' ? CFG.SIGNAL.lightRadius : CFG.FIRE.lightRadius) * (0.95 + Math.sin(t * 7 + b.x) * 0.05);
      const g = ctx.createRadialGradient(b.x, b.y, 6, b.x, b.y, R);
      g.addColorStop(0, 'rgba(255,170,70,0.34)');
      g.addColorStop(0.6, 'rgba(255,130,40,0.14)');
      g.addColorStop(1, 'rgba(255,120,30,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(b.x, b.y, R, 0, 6.29); ctx.fill();
    });
    ctx.globalCompositeOperation = 'source-over';
  }

  function drawWeather(ctx, game, t) {
    const weather = game.clock.weather;
    if (weather === 'rain') {
      ctx.strokeStyle = 'rgba(170,200,230,0.5)'; ctx.lineWidth = 1.3;
      for (let i = 0; i < 90; i++) {
        const x = (i * 97 + t * 620) % (CFG.W + 40) - 20;
        const y = (i * 57 + t * 940) % (CFG.H + 30) - 15;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 7, y + 16); ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(190,215,240,0.35)';
      for (let i = 0; i < 24; i++) {
        const x = (i * 211 + 30) % CFG.W, y = (i * 149 + Math.floor(t * 3 + i) * 40) % CFG.H;
        ctx.beginPath(); ctx.ellipse(x, y, 5, 2, 0, 0, 6.29); ctx.stroke();
      }
    } else if (weather === 'snow') {
      ctx.fillStyle = '#fff';
      for (let i = 0; i < 130; i++) {
        const x = (i * 89 + Math.sin(t * 0.7 + i) * 22 + CFG.W) % CFG.W;
        const y = (i * 131 + t * (26 + (i % 5) * 8)) % (CFG.H + 10) - 5;
        ctx.globalAlpha = 0.5 + (i % 5) * 0.1;
        ctx.beginPath(); ctx.arc(x, y, 1.4 + (i % 3) * 0.7, 0, 6.29); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }

  // ---- HUD ----
  function iconHeart(ctx, x, y, s) {
    ctx.fillStyle = '#e05252';
    ctx.beginPath();
    ctx.moveTo(x, y + s * 0.35);
    ctx.bezierCurveTo(x - s, y - s * 0.5, x - s * 0.45, y - s, x, y - s * 0.35);
    ctx.bezierCurveTo(x + s * 0.45, y - s, x + s, y - s * 0.5, x, y + s * 0.35);
    ctx.fill();
  }
  function iconBerry(ctx, x, y, s) {
    ctx.fillStyle = '#c94f6d';
    ctx.beginPath(); ctx.arc(x - s * 0.3, y, s * 0.55, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(x + s * 0.35, y + s * 0.1, s * 0.5, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#3f8340'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(x, y - s * 0.4); ctx.lineTo(x + s * 0.5, y - s * 0.9); ctx.stroke();
  }
  function iconFlame(ctx, x, y, s) {
    ctx.fillStyle = '#f5a623';
    ctx.beginPath();
    ctx.moveTo(x, y - s);
    ctx.quadraticCurveTo(x + s * 0.8, y, x, y + s * 0.7);
    ctx.quadraticCurveTo(x - s * 0.8, y, x, y - s);
    ctx.fill();
    ctx.fillStyle = '#ffe08a';
    ctx.beginPath();
    ctx.moveTo(x, y - s * 0.4);
    ctx.quadraticCurveTo(x + s * 0.4, y + s * 0.2, x, y + s * 0.5);
    ctx.quadraticCurveTo(x - s * 0.4, y + s * 0.2, x, y - s * 0.4);
    ctx.fill();
  }

  function drawHUD(ctx, game) {
    const p = game.player, clock = game.clock;
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    // Top-left stat bars with drawn icons.
    const stats = [
      { label: 'HEALTH', val: p.hp, col: '#e05252', icon: iconHeart },
      { label: 'HUNGER', val: p.hunger, col: '#f0a832', icon: iconBerry },
      { label: 'WARMTH', val: p.warmth, col: '#ff7a2a', icon: iconFlame },
    ];
    let sx = 14;
    ctx.font = 'bold 13px sans-serif';
    stats.forEach((st) => {
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.fillText(st.label, sx + 18, 20);
      st.icon(ctx, sx + 8, 20, 7);
      bar(ctx, sx + 78, 12, 92, 15, st.val / 100, st.col);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText(String(Math.round(st.val)), sx + 174, 20);
      ctx.font = 'bold 13px sans-serif';
      sx += 210;
    });
    // Top-right: night, dial, phase, weather, fire — right-aligned pill, all inside the frame.
    const fire = game.buildings.find((b) => b.kind === 'campfire' && b.lit);
    const fireTxt = fire ? 'FIRE LIT · ' + Math.ceil(fire.fuel) + 's' : 'FIRE OUT';
    const nightTxt = 'NIGHT ' + clock.night + '/3';
    const phaseTxt = clock.phase.toUpperCase();
    const weatherTxt = clock.weather.toUpperCase();
    ctx.font = 'bold 13px sans-serif';
    const tgap = 14, pad = 12, dialR = 9;
    const wNight = ctx.measureText(nightTxt).width;
    const wPhase = ctx.measureText(phaseTxt).width;
    const wWea = ctx.measureText(weatherTxt).width;
    const wFire = ctx.measureText(fireTxt).width;
    const totalW = pad * 2 + wNight + tgap + dialR * 2 + tgap + wPhase + tgap + wWea + tgap + wFire;
    const x0 = CFG.W - 14 - totalW, y0 = 8, hh = 30, cy = y0 + hh / 2;
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    rr(ctx, x0, y0, totalW, hh, 8); ctx.fill();
    ctx.textAlign = 'left';
    let tx = x0 + pad;
    ctx.fillStyle = '#fff';
    ctx.fillText(nightTxt, tx, cy); tx += wNight + tgap;
    // Day/night dial.
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(tx + dialR, cy, dialR, 0, 6.29); ctx.stroke();
    const total = CFG.CYCLE.day + CFG.CYCLE.dusk + CFG.CYCLE.night + CFG.CYCLE.dawn;
    const ang = (clock.t % total) / total * 6.283 - Math.PI / 2;
    ctx.fillStyle = EW.isNight(clock) ? '#cfd6ff' : '#ffd76a';
    ctx.beginPath();
    ctx.arc(tx + dialR + Math.cos(ang) * dialR, cy + Math.sin(ang) * dialR, 3.4, 0, 6.29);
    ctx.fill();
    tx += dialR * 2 + tgap;
    ctx.fillStyle = '#fff';
    ctx.fillText(phaseTxt, tx, cy); tx += wPhase + tgap;
    ctx.fillText(weatherTxt, tx, cy); tx += wWea + tgap;
    ctx.fillStyle = fire ? '#ffcf7a' : '#ff8a7a';
    ctx.fillText(fireTxt, tx, cy);
    // Objective line, centre top.
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    const obj = EW.objective(game);
    const ow = ctx.measureText(obj).width + 28;
    rr(ctx, CFG.W / 2 - ow / 2, 44, ow, 26, 13); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText(obj, CFG.W / 2, 57);
    // Bottom-left inventory.
    ctx.textAlign = 'left';
    ctx.font = 'bold 14px sans-serif';
    const caps = EW.caps(game);
    ctx.fillStyle = '#fff';
    ctx.fillText('WOOD ' + p.inv.wood + '/' + caps.wood, 14, CFG.H - 22);
    ctx.fillText('STONE ' + p.inv.stone + '/' + caps.stone, 118, CFG.H - 22);
    ctx.fillText('BERRIES ' + p.inv.berry + '/' + caps.berry, 232, CFG.H - 22);
    // Bottom-right hotbar.
    const btnW = 86, btnH = 26, gap = 6;
    let bx = CFG.W - 14 - (btnW + gap) * 6 + gap;
    const by = CFG.H - 44;
    EW.BUILD_ORDER.forEach((kind, i) => {
      const c = CFG.COSTS[kind];
      const locked = kind === 'signal' && clock.night < 3;
      const sel = EW.Input.buildIndex === i;
      ctx.fillStyle = sel ? 'rgba(255,210,110,0.95)' : 'rgba(0,0,0,0.55)';
      rr(ctx, bx, by, btnW, btnH, 6); ctx.fill();
      ctx.fillStyle = sel ? '#222' : (locked ? '#888' : '#fff');
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      const cost = (c.wood ? c.wood + 'w' : '') + (c.stone ? (c.wood ? '+' : '') + c.stone + 's' : '');
      ctx.fillText((i + 1) + ' ' + EW.BUILD_LABEL[kind] + ' ' + cost, bx + btnW / 2, by + btnH / 2);
      bx += btnW + gap;
    });
    // Hint + sound (sound sits above the hint, clear of the hotbar).
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '12px sans-serif';
    ctx.fillText('1–6 build · B cycle · R rotate wall · X demolish · E gather · Q eat · Space swing', CFG.W - 14, CFG.H - 52);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    rr(ctx, CFG.W - 108, CFG.H - 82, 94, 22, 6); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('sound · ' + (EW.Sound.muted ? 'off' : 'on'), CFG.W - 61, CFG.H - 71);
    // Contextual prompt near the player.
    const act = game.state === 'playing' ? EW.contextAction(game) : null;
    if (act) {
      const label = act.type === 'gather'
        ? 'E — gather ' + (act.node.kind === 'tree' ? 'wood' : act.node.kind === 'rock' ? 'stone' : 'berries')
        : act.type === 'feed' ? 'E — feed fire' : 'E — repair (1 wood)';
      ctx.font = 'bold 13px sans-serif';
      const w = ctx.measureText(label).width + 20;
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      rr(ctx, p.x - w / 2, p.y - 52, w, 24, 12); ctx.fill();
      ctx.fillStyle = '#ffe9a8';
      ctx.textAlign = 'center';
      ctx.fillText(label, p.x, p.y - 40);
    }
    // Toast.
    if (game.toastT > 0) {
      ctx.globalAlpha = Math.min(1, game.toastT);
      ctx.font = 'bold 14px sans-serif';
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      const tw = ctx.measureText(game.toast).width + 24;
      rr(ctx, CFG.W / 2 - tw / 2, CFG.H - 84, tw, 26, 13); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.fillText(game.toast, CFG.W / 2, CFG.H - 71);
      ctx.globalAlpha = 1;
    }
    // Floating combat/gather text.
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    game.fx.forEach((f) => {
      if (f.kind === 'float') {
        ctx.globalAlpha = Math.max(0, 1 - f.t / 1.1);
        ctx.fillStyle = f.text.charAt(0) === '-' ? '#ff9a8a' : '#b8e6a0';
        ctx.fillText(f.text, f.x, f.y - f.t * 26);
      }
    });
    ctx.globalAlpha = 1;
  }

  EW.objective = function (game) {
    const clock = game.clock;
    if (game.state === 'won') return 'The signal fire burns — rescue is coming. You survived the Long Night.';
    if (clock.phase === 'day' && clock.cycle === 0) return 'Day 1 — gather wood, stone and berries. Build a campfire before dark.';
    if (clock.phase === 'day' && clock.cycle === 1) return 'Day 2 — stock up. Tonight it rains and the fire burns faster.';
    if (clock.phase === 'day' && clock.cycle === 2) return 'Day 3 — overcast. Tonight is the snowstorm: build the signal fire.';
    if (clock.phase === 'night' && clock.night === 1) return 'Night 1 — one wolf hunts. Stay near the fire.';
    if (clock.phase === 'night' && clock.night === 2) return 'Night 2 — rain. The fire burns faster; two wolves hunt.';
    if (clock.phase === 'night' && clock.night === 3) return 'The last night — snowstorm. Three desperate wolves. Light the signal fire.';
    if (clock.phase === 'dawn') return 'Dawn — the wolves retreat. Berries regrow. Breathe, then rebuild.';
    return 'Dusk — get back to camp. Night is coming.';
  };

  // ---- overlays ----
  function drawOverlay(ctx, game, title, lines, hint) {
    ctx.fillStyle = 'rgba(8,12,28,0.62)';
    ctx.fillRect(0, 0, CFG.W, CFG.H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 44px sans-serif';
    ctx.fillText(title, CFG.W / 2, 250);
    ctx.fillStyle = '#fff';
    ctx.font = '20px sans-serif';
    lines.forEach((ln, i) => ctx.fillText(ln, CFG.W / 2, 310 + i * 32));
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 17px sans-serif';
    ctx.fillText(hint, CFG.W / 2, 310 + lines.length * 32 + 30);
  }

  EW.render = function (ctx, game, t) {
    drawTerrain(ctx, game, t);
    // Sort drawables by y so nearer things overlap farther ones.
    const draws = [];
    game.world.trees.forEach((tr) => draws.push({ y: tr.y, f: () => drawTree(ctx, tr, t) }));
    game.world.rocks.forEach((r) => draws.push({ y: r.y, f: () => drawRock(ctx, r) }));
    game.world.bushes.forEach((b) => draws.push({ y: b.y, f: () => drawBush(ctx, b, t) }));
    game.buildings.forEach((b) => draws.push({ y: b.y, f: () => drawBuilding(ctx, game, b, t) }));
    game.wolves.forEach((w) => draws.push({ y: w.y, f: () => drawWolf(ctx, game, w, t) }));
    draws.push({ y: game.player.y, f: () => drawPlayer(ctx, game, t) });
    draws.sort((a, b) => a.y - b.y);
    draws.forEach((d) => d.f());
    drawGhost(ctx, game);
    drawNight(ctx, game, t);
    drawWeather(ctx, game, t);
    // Vignette.
    const vg = ctx.createRadialGradient(CFG.W / 2, CFG.H / 2, CFG.H * 0.42, CFG.W / 2, CFG.H / 2, CFG.H * 0.85);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.32)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, CFG.W, CFG.H);
    // FX poofs.
    game.fx.forEach((f) => {
      if (f.kind === 'poof') {
        ctx.globalAlpha = Math.max(0, 0.7 - f.t);
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(f.x, f.y, 6 + f.t * 26, 0, 6.29); ctx.stroke();
        ctx.globalAlpha = 1;
      }
    });
    drawHUD(ctx, game);
    if (game.state === 'title') {
      drawOverlay(ctx, game, 'EMBERWOOD', ['The Long Night', 'Survive three nights in the forest.', 'Gather. Build. Keep the fire alive.'], 'Press Enter or click to begin');
    } else if (game.state === 'won') {
      drawOverlay(ctx, game, 'YOU SURVIVED', ['Three nights. Rain, snow, and wolves.', 'The signal fire is lit — rescue is coming.'], 'Press R to play again');
    } else if (game.state === 'lost') {
      drawOverlay(ctx, game, 'THE FOREST KEEPS YOU', ['The long night was too much.', 'Gather more, build sooner, stay warm.'], 'Press R to try again');
    } else if (game.state === 'paused') {
      drawOverlay(ctx, game, 'PAUSED', ['The forest waits.'], 'Press P to resume');
    }
  };
})(window.EW = window.EW || {});
