// Rift Duel — headless playtest of the pure-logic world (no DOM, no
// canvas). Proves the game really plays: rounds end with a winner, moves
// land, blocking cuts damage, projectiles fly and hit, rematch resets, and
// a staged simulation replays identically from the same seed.
//   node playtest.mjs

import { makeWorld, PHASE_FIGHT, PHASE_MATCH_END, PHASE_ROUND_END, STEP } from './game/src/world.js';
import { MOVES } from './game/src/config.js';

let failures = 0;
function check(name, ok, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failures += 1;
}
const IDLE = {
  left: false, right: false, jump: false, block: false,
  jab: false, kick: false, blast: false,
};

function run(world, seconds, plan) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const [p0, p1] = plan(world.time, world);
    world.step(STEP, p0, p1);
    if (world.phase === PHASE_MATCH_END) break;
  }
}

// 1. CPU vs CPU: a full match finishes with a winner in best-of-3.
{
  const w = makeWorld(7);
  w.fighters[0].cpu = true;
  w.fighters[1].cpu = true;
  let guard = 0;
  while (w.phase !== PHASE_MATCH_END && guard < 60 * 400) {
    w.step(STEP, IDLE, IDLE);
    guard += 1;
  }
  check('cpu vs cpu match ends with a winner', w.phase === PHASE_MATCH_END && w.winner,
    `phase=${w.phase} winner=${w.winner ? w.winner.def.name : 'none'} rounds=${w.fighters[0].roundsWon}-${w.fighters[1].roundsWon} sim=${(guard / 60).toFixed(0)}s`);
}

// 2. A jab thrown in range lands and lowers the foe's health.
{
  const w = makeWorld(3);
  w.fighters[0].x = 640;
  w.fighters[1].x = 700;
  w.phase = PHASE_FIGHT;
  w.phaseT = 0;
  const hp0 = w.fighters[1].hp;
  // One jab press only: pad.jab is edge-triggered in the browser (a key
  // press), so the plan pulses it on the first step, then lets go.
  run(w, 0.5, (t) => [t < STEP ? { ...IDLE, jab: true } : IDLE, IDLE]);
  check('jab in range damages the foe', w.fighters[1].hp === hp0 - MOVES.jab.damage,
    `hp ${hp0} -> ${w.fighters[1].hp}`);
}

// 3. Blocking cuts the same kick to chip damage.
{
  const open = makeWorld(3);
  open.fighters[0].x = 640;
  open.fighters[1].x = 700;
  open.phase = PHASE_FIGHT;
  const hpOpen = open.fighters[1].hp;
  run(open, 0.6, () => [{ ...IDLE, kick: true }, IDLE]);
  const blocked = makeWorld(3);
  blocked.fighters[0].x = 640;
  blocked.fighters[1].x = 700;
  blocked.phase = PHASE_FIGHT;
  const hpBlocked = blocked.fighters[1].hp;
  run(blocked, 0.6, () => [{ ...IDLE, kick: true }, { ...IDLE, block: true }]);
  check('block reduces a kick to chip damage',
    open.fighters[1].hp === hpOpen - MOVES.kick.damage
    && blocked.fighters[1].hp === hpBlocked - 2,
    `open ${hpOpen}->${open.fighters[1].hp}, blocked ${hpBlocked}->${blocked.fighters[1].hp}`);
}

// 4. A blast fires a projectile that crosses the arena and can hit.
{
  const w = makeWorld(5);
  w.fighters[1].meter = 100;
  w.fighters[0].x = 300;
  w.fighters[1].x = 1000;
  w.phase = PHASE_FIGHT;
  run(w, 0.5, () => [IDLE, { ...IDLE, blast: true }]);
  const fired = w.projectiles.length === 1;
  const hp0 = w.fighters[0].hp;
  run(w, 2.0, () => [IDLE, IDLE]);
  check('blast fires a projectile that hits across the arena', fired && w.fighters[0].hp < hp0,
    `projectile fired=${fired}, hp ${hp0} -> ${w.fighters[0].hp}`);
}

// 5. A round ends by KO and the winner takes the round.
{
  const w = makeWorld(9);
  w.fighters[1].hp = 12;
  w.fighters[0].x = 640;
  w.fighters[1].x = 700;
  w.phase = PHASE_FIGHT;
  // Chase the foe down after each knockback, as a player would: walk in
  // when out of range, kick when close.
  run(w, 6.0, () => {
    const dist = Math.abs(w.fighters[1].x - w.fighters[0].x);
    return [dist > 110 ? { ...IDLE, right: true } : { ...IDLE, kick: true }, IDLE];
  });
  // The first KO ends round 1 (a round win is banked), then round 2 starts
  // and the fight continues — so assert the KO happened and the round was
  // scored, not that the phase is still frozen at round end.
  const koFired = w.events.some((e) => e.kind === 'ko' && e.winner === 'kael');
  check('round ends by KO with a round winner',
    koFired && w.fighters[0].roundsWon >= 1,
    `ko fired=${koFired} rounds=${w.fighters[0].roundsWon} phase=${w.phase}`);
}

// 6. The timer expiring ends the round (time-up path).
{
  const w = makeWorld(11);
  w.phase = PHASE_FIGHT;
  w.timer = 0.4;
  run(w, 1.0, () => [IDLE, IDLE]);
  check('timer expiry ends the round', w.phase === PHASE_ROUND_END && w.timeUp,
    `phase=${w.phase} banner=${w.banner}`);
}

// 7. Rematch resets the match: full health, no rounds won, round 1.
{
  const w = makeWorld(7);
  w.fighters[0].cpu = true;
  w.fighters[1].cpu = true;
  let guard = 0;
  while (w.phase !== PHASE_MATCH_END && guard < 60 * 400) {
    w.step(STEP, IDLE, IDLE);
    guard += 1;
  }
  w.reset();
  check('rematch resets health, rounds and timer',
    w.fighters[0].hp === 100 && w.fighters[1].hp === 100
    && w.fighters[0].roundsWon === 0 && w.round === 1 && w.timer === 60,
    `hp=${w.fighters[0].hp}/${w.fighters[1].hp} rounds=${w.fighters[0].roundsWon} round=${w.round}`);
}

// 8. Same seed + same script replays byte-identically (staged shots).
{
  const trace = (seed) => {
    const w = makeWorld(seed);
    w.fighters[0].cpu = true;
    w.fighters[1].cpu = true;
    const marks = [];
    for (let i = 0; i < 60 * 20; i += 1) {
      w.step(STEP, IDLE, IDLE);
      if (i % 120 === 0) marks.push([w.fighters[0].hp, w.fighters[1].hp, Math.round(w.fighters[0].x), Math.round(w.fighters[1].x)]);
      if (w.phase === PHASE_MATCH_END) break;
    }
    return JSON.stringify(marks);
  };
  check('same seed replays identically', trace(4) === trace(4), 'deterministic trace');
}

if (failures > 0) {
  console.error(`playtest: ${failures} FAILURE(S)`);
  process.exitCode = 1;
} else {
  console.log('playtest: all checks passed');
}
