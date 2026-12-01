// EMBERWOOD: The Long Night — the clearing: trees, rocks, berry bushes, pond, terrain.
// All placement is seeded, so ?seed=N always builds the same world.
(function (EW) {
  const CFG = EW.CFG;

  EW.createWorld = function (seed) {
    const rng = EW.makeRng(seed);
    const world = {
      seed: seed,
      pond: { x: 1010, y: 130, rx: 130, ry: 78 },
      camp: { x: 640, y: 400 },
      trees: [], rocks: [], bushes: [],
      leaves: [], moss: [], dirt: [], grassTufts: [],
    };

    // Scatter terrain dressing first (purely visual).
    for (let i = 0; i < 260; i++) {
      world.leaves.push({ x: rng() * CFG.W, y: rng() * CFG.H, r: 2 + rng() * 3.5, rot: rng() * 6.28, hue: rng() });
    }
    for (let i = 0; i < 46; i++) {
      world.moss.push({ x: rng() * CFG.W, y: rng() * CFG.H, rx: 12 + rng() * 30, ry: 8 + rng() * 18 });
    }
    for (let i = 0; i < 22; i++) {
      world.dirt.push({ x: rng() * CFG.W, y: rng() * CFG.H, rx: 18 + rng() * 34, ry: 12 + rng() * 22 });
    }
    for (let i = 0; i < 320; i++) {
      world.grassTufts.push({ x: rng() * CFG.W, y: rng() * CFG.H, h: 4 + rng() * 7, lean: (rng() - 0.5) * 4 });
    }

    const farFromCamp = (x, y, d) => EW.dist(x, y, world.camp.x, world.camp.y) > d;
    const inPond = (x, y, pad) => {
      const dx = (x - world.pond.x) / (world.pond.rx + pad);
      const dy = (y - world.pond.y) / (world.pond.ry + pad);
      return dx * dx + dy * dy < 1;
    };
    const clearOf = (x, y, r, list) => list.every((n) => EW.dist(x, y, n.x, n.y) > r + n.r + 6);

    // Trees (wood). Keep the camp centre open and the pond clear.
    let guard = 0;
    while (world.trees.length < 34 && guard++ < 800) {
      const x = 30 + rng() * (CFG.W - 60), y = 60 + rng() * (CFG.H - 110);
      const r = 13 + rng() * 7;
      if (!farFromCamp(x, y, 130) || inPond(x, y, 24)) continue;
      if (!clearOf(x, y, r, world.trees)) continue;
      world.trees.push({ kind: 'tree', x: x, y: y, r: r, amount: CFG.NODES.treeWood, max: CFG.NODES.treeWood, sway: rng() * 6.28, tint: rng() });
    }
    // Rocks (stone).
    guard = 0;
    while (world.rocks.length < 15 && guard++ < 600) {
      const x = 30 + rng() * (CFG.W - 60), y = 60 + rng() * (CFG.H - 110);
      const r = 11 + rng() * 8;
      if (!farFromCamp(x, y, 110) || inPond(x, y, 18)) continue;
      if (!clearOf(x, y, r, world.trees) || !clearOf(x, y, r, world.rocks)) continue;
      world.rocks.push({ kind: 'rock', x: x, y: y, r: r, amount: CFG.NODES.rockStone, max: CFG.NODES.rockStone, rot: rng() * 6.28, tint: rng() });
    }
    // Berry bushes.
    guard = 0;
    while (world.bushes.length < 12 && guard++ < 600) {
      const x = 30 + rng() * (CFG.W - 60), y = 60 + rng() * (CFG.H - 110);
      const r = 12 + rng() * 5;
      if (!farFromCamp(x, y, 100) || inPond(x, y, 18)) continue;
      if (!clearOf(x, y, r, world.trees) || !clearOf(x, y, r, world.rocks) || !clearOf(x, y, r, world.bushes)) continue;
      world.bushes.push({ kind: 'bush', x: x, y: y, r: r, amount: CFG.NODES.bushBerry, max: CFG.NODES.bushBerry, tint: rng() });
    }
    return world;
  };

  // Dawn regrowth: berries come back, trees and rocks partly replenish.
  EW.regrowAtDawn = function (world) {
    world.bushes.forEach((b) => { b.amount = b.max; });
    world.trees.forEach((t) => { t.amount = Math.min(t.max, t.amount + 1); });
    world.rocks.forEach((r) => { r.amount = Math.min(r.max, r.amount + 1); });
  };

  EW.allNodes = function (world) {
    return world.trees.concat(world.rocks, world.bushes);
  };

  EW.nodeAt = function (world, x, y, range) {
    let best = null, bestD = range;
    EW.allNodes(world).forEach((n) => {
      if (n.amount <= 0) return;
      const d = EW.dist(x, y, n.x, n.y) - n.r;
      if (d < bestD) { bestD = d; best = n; }
    });
    return best;
  };

  EW.inPond = function (world, x, y, pad) {
    const dx = (x - world.pond.x) / (world.pond.rx + (pad || 0));
    const dy = (y - world.pond.y) / (world.pond.ry + (pad || 0));
    return dx * dx + dy * dy < 1;
  };

  // True when a circle of radius r at (x,y) is blocked by terrain or a node.
  EW.terrainBlocked = function (world, x, y, r) {
    if (x < r + 8 || x > CFG.W - r - 8 || y < r + 40 || y > CFG.H - r - 8) return true;
    if (EW.inPond(world, x, y, 2)) return true;
    const nodes = EW.allNodes(world);
    for (let i = 0; i < nodes.length; i++) {
      if (EW.dist(x, y, nodes[i].x, nodes[i].y) < r + nodes[i].r * 0.8) return true;
    }
    return false;
  };
})(window.EW = window.EW || {});
