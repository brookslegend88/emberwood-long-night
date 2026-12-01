// EMBERWOOD: The Long Night — configuration (all tuning in one place).
(function (EW) {
  EW.CFG = {
    W: 1280,
    H: 720,
    // One cycle is 120s: 60 day, 10 dusk, 40 night, 10 dawn. Three cycles = 6 minutes.
    CYCLE: { day: 60, dusk: 10, night: 40, dawn: 10 },
    NIGHTS: 3,
    PLAYER: { speed: 172, radius: 14 },
    CAPS: { wood: 15, stone: 10, berry: 10 },
    CHEST_BONUS: { wood: 10, stone: 6, berry: 6 },
    // Hunger: drains 0.4/s, so 100 hunger lasts ~250s without food. A berry gives 25.
    HUNGER_DRAIN: 0.4,
    BERRY_FOOD: 25,
    STARVE_DPS: 2,
    // Warmth: night 1.0/s, rain adds 0.8/s, snow drains 2.2/s. Day sun regens 2/s.
    WARMTH: { nightDrain: 1.0, rainExtra: 0.8, snowDrain: 2.2, dayRegen: 2.0, fireRate: 6, shelterRate: 4, coldDps: 2.5 },
    FIRE: { fuelStart: 60, feedSeconds: 25, burnRain: 1.6, burnSnow: 1.3, lightRadius: 140, healRate: 2 },
    SIGNAL: { lightRadius: 210 },
    WOLF: {
      speed: 140, speedNight3: 182, hp: 40, bite: 10, biteCooldown: 1.5,
      telegraph: 0.7, lungeSpeed: 340, knockback: 130, swingDmg: 15, swingRange: 72,
      fireRadius: 140, desperateRadius: 60, chewDmg: 12, chewCooldown: 1.0,
    },
    BUILD: { range: 140, grid: 34, demolishRefund: 0.5, repairWood: 1, repairAmount: 30 },
    COSTS: {
      campfire: { wood: 3, stone: 2 },
      wall: { wood: 4, stone: 0 },
      shelter: { wood: 6, stone: 0 },
      trap: { wood: 3, stone: 1 },
      chest: { wood: 5, stone: 2 },
      signal: { wood: 8, stone: 4 },
    },
    DURABILITY: { wall: 60, shelter: 80, trap: 40, chest: 50, signal: 100, campfire: 9999 },
    TRAP: { damage: 25, wear: 20 },
    GATHER: { range: 62, cooldown: 0.4 },
    NODES: { treeWood: 3, rockStone: 2, bushBerry: 2 },
  };

  // Building menu order (keys 1-6).
  EW.BUILD_ORDER = ['campfire', 'wall', 'shelter', 'trap', 'chest', 'signal'];
  EW.BUILD_LABEL = {
    campfire: 'FIRE', wall: 'WALL', shelter: 'SHELTER',
    trap: 'TRAP', chest: 'CHEST', signal: 'SIGNAL',
  };

  // Seeded RNG (mulberry32) so ?seed=N reproduces the same clearing.
  EW.makeRng = function (seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  EW.clamp = function (v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; };
  EW.dist = function (x1, y1, x2, y2) { const dx = x2 - x1, dy = y2 - y1; return Math.sqrt(dx * dx + dy * dy); };
  EW.lerp = function (a, b, t) { return a + (b - a) * t; };
})(window.EW = window.EW || {});
