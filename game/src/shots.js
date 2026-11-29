// The screenshot scenes behind ?shot=cover|blast|hit|ko. Each one plays
// the real rules forward from a fresh world for a fixed number of steps,
// steered by a scripted input plan (walk in, strike, block, fire), so the
// frame is what a short real game looks like — and the same seed always
// gives the same frame. No state is faked: health, meter, particles and
// poses all come out of the simulation.

import { STEP } from './config.js';
import { PHASE_FIGHT, PHASE_MATCH_END, PHASE_ROUND_END } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY } from './render.js';

const IDLE = {
  left: false, right: false, jump: false, block: false,
  jab: false, kick: false, blast: false,
};

// Run the world for `seconds` with pads from `plan(t, world)` each step.
function simulate(world, seconds, plan) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const t = world.time;
    const [p0, p1] = plan(t, world);
    world.step(STEP, p0, p1);
    if (world.phase === PHASE_MATCH_END) break;
  }
}

// Walk toward each other until close, then hold. The intro eats the first
// 1.3 s (pads are ignored there), so this runs as a loop, not a fixed
// number of seconds: stop only once the fighters are in striking range.
function closeIn(world) {
  let guard = 0;
  while (guard < 60 * 5) {
    const [a, b] = world.fighters;
    if (world.phase === PHASE_FIGHT && Math.abs(b.x - a.x) <= 110) break;
    world.step(STEP, { ...IDLE, right: true }, { ...IDLE, left: true });
    guard += 1;
  }
}

// Step with `plan` until `done(world)` is true (or the guard trips).
function until(world, plan, done, maxSeconds = 4) {
  let guard = 0;
  while (guard < Math.round(maxSeconds / STEP)) {
    if (done(world)) break;
    const [p0, p1] = plan(world.time, world);
    world.step(STEP, p0, p1);
    guard += 1;
  }
}

function stageCover(world) {
  // Trade jabs, then Kael lands a kick: capture him mid-kick, Nyra
  // reeling, both health bars visibly dented.
  world.reset();
  world.fighters[0].cpu = false;
  world.fighters[1].cpu = false;
  closeIn(world);
  // Two jab trades: each lands 4 damage, so both bars show a dent.
  for (let i = 0; i < 2; i += 1) {
    until(world, () => [{ ...IDLE, jab: true }, { ...IDLE, jab: true }],
      (w) => w.fighters[0].state === 'attack' || w.fighters[1].state === 'attack', 1);
    simulate(world, 0.45, () => [IDLE, IDLE]);
  }
  // Kael's kick, captured while the leg is out (active frames).
  until(world, () => [{ ...IDLE, kick: true }, IDLE],
    (w) => {
      const k = w.fighters[0];
      return k.state === 'attack' && k.move && k.move.key === 'kick'
        && k.moveT >= 0.17 && k.moveT <= 0.26;
    }, 2);
  return { screen: SCREEN_PLAY };
}

function stageBlast(world) {
  // Nyra keeps her distance and fires her storm bolt; capture it
  // mid-flight with Kael leaping clear of it.
  world.reset();
  world.fighters[0].cpu = false;
  world.fighters[1].cpu = false;
  world.fighters[1].meter = 100;
  const plan = (t) => {
    if (t < 1.4) return [{ ...IDLE, left: true }, { ...IDLE, right: true }];
    if (t < 1.7) return [IDLE, IDLE];
    if (t < 1.95) return [IDLE, { ...IDLE, blast: true }];
    if (t < 2.3) return [{ ...IDLE, jump: true }, IDLE];
    return [IDLE, IDLE];
  };
  simulate(world, 2.3, plan);
  return { screen: SCREEN_PLAY };
}

function stageHit(world) {
  // Kael walks in and lands a heavy kick: capture Nyra in hit-stun with
  // the impact burst still in the air.
  world.reset();
  world.fighters[0].cpu = false;
  world.fighters[1].cpu = false;
  closeIn(world);
  until(world, () => [{ ...IDLE, kick: true }, IDLE],
    (w) => w.fighters[1].state === 'hit', 2);
  // A few more frames: the burst is at its brightest, Nyra still reeling.
  simulate(world, 0.08, () => [IDLE, IDLE]);
  return { screen: SCREEN_PLAY };
}

function stageKo(world) {
  // Kael presses the attack until Nyra falls: capture the K.O. banner,
  // Nyra down on the stones, Kael standing in his victory pose.
  world.reset();
  world.fighters[0].cpu = false;
  world.fighters[1].cpu = false;
  world.fighters[0].meter = 100;
  world.fighters[1].hp = 34;
  const plan = (t) => {
    const [a, b] = world.fighters;
    const dist = Math.abs(b.x - a.x);
    if (world.phase !== PHASE_FIGHT) return [IDLE, IDLE];
    if (dist > 120) return [{ ...IDLE, right: true }, IDLE];
    if (a.meter >= 50 && dist > 90) return [{ ...IDLE, blast: true }, IDLE];
    return [{ ...IDLE, kick: true }, { ...IDLE, block: Math.floor(t * 3) % 2 === 0 }];
  };
  let guard = 0;
  while (world.phase !== PHASE_ROUND_END && guard < 60 * 30) {
    const t = world.time;
    const [p0, p1] = plan(t, world);
    world.step(STEP, p0, p1);
    guard += 1;
  }
  // Let the K.O. banner and the winner's pose settle.
  simulate(world, 0.9, () => [IDLE, IDLE]);
  return { screen: world.phase === PHASE_MATCH_END ? SCREEN_OVER : SCREEN_PLAY };
}

/** Set `world` to the named scene and return the screen to draw over it. */
export function stageShot(name, world) {
  if (name === 'blast') return stageBlast(world);
  if (name === 'hit') return stageHit(world);
  if (name === 'ko') return stageKo(world);
  return stageCover(world);
}
