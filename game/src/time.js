// EMBERWOOD: The Long Night — the clock: day/night cycle and weather per night.
(function (EW) {
  const CFG = EW.CFG;

  EW.createClock = function () {
    return { t: 0, cycle: 0, phase: 'day', phaseT: 0, weather: 'clear', night: 1, dawned: 0 };
  };

  // Advance the clock by dt seconds. Returns events that happened this step.
  EW.tickClock = function (clock, dt) {
    const events = [];
    const C = CFG.CYCLE;
    const total = C.day + C.dusk + C.night + C.dawn;
    const prevPhase = clock.phase;
    const prevCycle = clock.cycle;
    clock.t += dt;
    clock.cycle = Math.floor(clock.t / total);
    const inCycle = clock.t - clock.cycle * total;
    let phase, phaseT;
    if (inCycle < C.day) { phase = 'day'; phaseT = inCycle / C.day; }
    else if (inCycle < C.day + C.dusk) { phase = 'dusk'; phaseT = (inCycle - C.day) / C.dusk; }
    else if (inCycle < C.day + C.dusk + C.night) { phase = 'night'; phaseT = (inCycle - C.day - C.dusk) / C.night; }
    else { phase = 'dawn'; phaseT = (inCycle - C.day - C.dusk - C.night) / C.dawn; }
    clock.phase = phase;
    clock.phaseT = phaseT;
    // Night number is 1-based: cycle 0 is night 1, cycle 1 is night 2, cycle 2 is night 3.
    clock.night = Math.min(CFG.NIGHTS, clock.cycle + 1);
    // Weather follows the night: clear, heavy rain, snowstorm. Day 3 is overcast.
    if (phase === 'night') {
      clock.weather = clock.night === 1 ? 'clear' : clock.night === 2 ? 'rain' : 'snow';
    } else if (clock.cycle === 2 && phase === 'day') {
      clock.weather = 'overcast';
    } else if (phase === 'day' || phase === 'dawn') {
      clock.weather = 'clear';
    }
    if (phase !== prevPhase) events.push({ type: 'phase', from: prevPhase, to: phase, night: clock.night });
    if (clock.cycle !== prevCycle) events.push({ type: 'cycle', cycle: clock.cycle });
    if (phase === 'dawn' && clock.dawned < clock.cycle + 1) {
      clock.dawned = clock.cycle + 1;
      events.push({ type: 'dawn', cycle: clock.cycle });
    }
    return events;
  };

  EW.isNight = function (clock) { return clock.phase === 'night'; };
  EW.isDay = function (clock) { return clock.phase === 'day' || clock.phase === 'dawn'; };

  // 0..1 darkness for lighting: 0 bright day, 1 deep night.
  EW.darkness = function (clock) {
    if (clock.phase === 'day') return clock.cycle === 2 ? 0.18 : 0;
    if (clock.phase === 'dusk') return 0.45 * clock.phaseT + 0.05;
    if (clock.phase === 'night') return clock.weather === 'rain' ? 0.92 : clock.weather === 'snow' ? 0.8 : 0.85;
    return 0.45 * (1 - clock.phaseT); // dawn lightens
  };

  // Fuel burn multiplier for the campfire in the current weather.
  EW.fuelBurn = function (clock) {
    if (clock.weather === 'rain') return CFG.FIRE.burnRain;
    if (clock.weather === 'snow') return CFG.FIRE.burnSnow;
    return 1;
  };
})(window.EW = window.EW || {});
