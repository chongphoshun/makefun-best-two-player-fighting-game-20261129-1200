// Rift Duel — the fight itself: two fighters, fixed-step physics, three
// moves with three different ranges, meter and projectiles, best-of-3
// rounds. Pure logic: no DOM, no canvas, so the same file runs headless in
// Node for the playtest and in the browser for the game.

import {
  ARENA, BODY, FIGHTERS, GRAVITY, GROUND_Y, MOVES, PROJECTILE_SPEED,
  ROUND_TIME, ROUNDS_TO_WIN, STEP,
} from './config.js';
import { makeRng } from './rng.js';

export const PHASE_INTRO = 'intro';
export const PHASE_FIGHT = 'fight';
export const PHASE_ROUND_END = 'roundEnd';
export const PHASE_MATCH_END = 'matchEnd';

const INTRO_LEN = 1.3;
const ROUND_END_LEN = 1.7;
const CHIP = { jab: 1, kick: 2, blast: 3 };

function makeFighter(def, x, facing) {
  return {
    def,
    x,
    y: GROUND_Y,
    vx: 0,
    vy: 0,
    facing,
    hp: 100,
    meter: 0,
    roundsWon: 0,
    state: 'idle',
    stateT: 0,
    move: null,
    moveT: 0,
    hasHit: false,
    onGround: true,
    blocking: false,
    cpu: false,
  };
}

export function makeWorld(seed = 1) {
  const rng = makeRng(seed);
  const world = {
    rng,
    time: 0,
    round: 1,
    timer: ROUND_TIME,
    phase: PHASE_INTRO,
    phaseT: 0,
    banner: 'ROUND 1',
    winner: null,
    roundWinner: null,
    timeUp: false,
    fighters: [
      makeFighter(FIGHTERS.kael, 420, 1),
      makeFighter(FIGHTERS.nyra, 860, -1),
    ],
    projectiles: [],
    particles: [],
    events: [],
    onEvent: null,
    reset() {
      world.time = 0;
      world.round = 1;
      world.timer = ROUND_TIME;
      world.phase = PHASE_INTRO;
      world.phaseT = 0;
      world.banner = 'ROUND 1';
      world.winner = null;
      world.roundWinner = null;
      world.timeUp = false;
      world.fighters = [
        makeFighter(FIGHTERS.kael, 420, 1),
        makeFighter(FIGHTERS.nyra, 860, -1),
      ];
      world.projectiles = [];
      world.particles = [];
      world.events = [];
    },
    startRound() {
      world.phase = PHASE_INTRO;
      world.phaseT = 0;
      world.timer = ROUND_TIME;
      world.banner = `ROUND ${world.round}`;
      world.roundWinner = null;
      world.timeUp = false;
      world.projectiles = [];
      for (const f of world.fighters) {
        f.hp = 100;
        f.meter = Math.min(f.meter, 100);
        f.state = 'idle';
        f.stateT = 0;
        f.move = null;
        f.vx = 0;
        f.vy = 0;
        f.y = GROUND_Y;
        f.onGround = true;
        f.blocking = false;
      }
      world.fighters[0].x = 420;
      world.fighters[1].x = 860;
      world.fighters[0].facing = 1;
      world.fighters[1].facing = -1;
      world.emit('round', { round: world.round });
    },
  };

  world.emit = (kind, data) => {
    const ev = { kind, ...data };
    world.events.push(ev);
    if (world.onEvent) world.onEvent(ev);
  };

  function burst(x, y, color, n, speed) {
    for (let i = 0; i < n; i += 1) {
      const a = rng() * Math.PI * 2;
      const v = speed * (0.4 + rng() * 0.8);
      world.particles.push({
        x, y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 80,
        life: 0.35 + rng() * 0.25,
        max: 0.6,
        color,
        size: 3 + rng() * 5,
      });
    }
  }

  function bodyBox(f) {
    return {
      x: f.x - BODY.width / 2,
      y: f.y - BODY.height,
      w: BODY.width,
      h: BODY.height,
    };
  }

  function startMove(f, key) {
    const move = MOVES[key];
    if (key === 'blast' && f.meter < (move.cost || 0)) return false;
    if (key === 'blast') f.meter -= move.cost;
    f.move = move;
    f.moveT = 0;
    f.hasHit = false;
    f.state = 'attack';
    f.stateT = 0;
    f.vx = 0;
    return true;
  }

  function applyHit(att, def, move, projectile) {
    const blocked = def.blocking && def.onGround && def.facing === -att.facing;
    const chip = blocked ? CHIP[move.key] || 1 : 0;
    const damage = blocked ? chip : move.damage;
    def.hp = Math.max(0, def.hp - damage);
    att.meter = Math.min(100, att.meter + move.meter);
    def.meter = Math.min(100, def.meter + 4);
    const dir = att.facing;
    if (blocked) {
      def.vx = dir * 50;
      burst(def.x + dir * -20, def.y - 100, '#9fd8ff', 6, 160);
      world.emit('block', { by: def.def.id });
    } else {
      def.state = 'hit';
      def.stateT = 0;
      def.move = null;
      def.vx = dir * move.knockback;
      def.vy = move.key === 'kick' ? -160 : 0;
      def.onGround = move.key === 'kick' ? false : def.onGround;
      burst(def.x, def.y - 95, att.def.glow, move.key === 'kick' ? 16 : 10, 320);
      world.emit('hit', { by: att.def.id, move: move.key, damage });
    }
    if (def.hp <= 0) endRound(att, def, false);
  }

  function fireProjectile(f) {
    world.projectiles.push({
      x: f.x + f.facing * 46,
      y: f.y - 108,
      vx: f.facing * PROJECTILE_SPEED,
      owner: f,
      kind: f.def.id,
      damage: MOVES.blast.damage,
      dead: false,
    });
    world.emit('blast', { by: f.def.id });
  }

  function endRound(winner, loser, timeUp) {
    if (world.phase !== PHASE_FIGHT) return;
    world.phase = PHASE_ROUND_END;
    world.phaseT = 0;
    world.roundWinner = winner;
    world.timeUp = timeUp;
    winner.roundsWon += 1;
    // A KO puts the loser on the stones; a time-up win leaves both
    // standing — only the score changes.
    loser.state = timeUp ? 'idle' : 'ko';
    loser.stateT = 0;
    loser.move = null;
    winner.state = 'win';
    winner.stateT = 0;
    winner.move = null;
    world.banner = timeUp ? 'TIME UP' : 'K.O.';
    burst(loser.x, loser.y - 80, winner.def.glow, 26, 420);
    world.emit('ko', { winner: winner.def.id, timeUp });
  }

  function endMatch() {
    world.phase = PHASE_MATCH_END;
    world.phaseT = 0;
    world.winner = world.roundWinner;
    world.banner = `${world.winner.def.name} WINS`;
    world.emit('match', { winner: world.winner.def.id });
  }

  // The CPU: walks into range, strikes when close, blocks when the enemy
  // winds up, fires its blast from far away. Deliberately beatable.
  function cpuPad(me, foe) {
    const dist = Math.abs(foe.x - me.x);
    const dir = foe.x > me.x ? 1 : -1;
    const pad = {
      left: false, right: false, jump: false, block: false,
      jab: false, kick: false, blast: false,
    };
    if (me.state === 'hit' || me.state === 'ko') return pad;
    const r = rng();
    if (foe.state === 'attack' && foe.move && foe.moveT < foe.move.startup && dist < 140 && r < 0.55) {
      pad.block = true;
      return pad;
    }
    if (dist > 240) {
      if (me.meter >= 50 && r < 0.3) pad.blast = true;
      else if (dir < 0) pad.left = true;
      else pad.right = true;
      if (r < 0.02) pad.jump = true;
    } else if (dist > 100) {
      if (dir < 0) pad.left = true;
      else pad.right = true;
      if (r < 0.05) pad.jump = true;
    } else if (me.state !== 'attack') {
      if (r < 0.45) pad.jab = true;
      else if (r < 0.7) pad.kick = true;
      else if (me.meter >= 50) pad.blast = true;
      else pad.block = r < 0.15;
    }
    return pad;
  }

  function stepFighter(f, foe, pad, dt) {
    f.stateT += dt;
    if (f.state === 'ko' || f.state === 'win') {
      f.vx *= 0.86;
      f.x += f.vx * dt;
      f.x = Math.max(ARENA.left, Math.min(ARENA.right, f.x));
      return;
    }
    // Face the foe whenever free to act.
    if (f.state !== 'attack' && f.state !== 'hit') {
      f.facing = foe.x >= f.x ? 1 : -1;
    }
    if (f.state === 'hit') {
      if (f.stateT >= (f.lastHitstun || 0.16)) {
        f.state = 'idle';
        f.stateT = 0;
      }
    } else if (f.state === 'attack' && f.move) {
      f.moveT += dt;
      const m = f.move;
      if (m.key === 'blast' && !f.hasHit && f.moveT >= m.startup) {
        fireProjectile(f);
        f.hasHit = true;
      }
      if (f.moveT >= m.startup && f.moveT <= m.startup + m.active && !f.hasHit && m.key !== 'blast') {
        const reach = f.x + f.facing * (m.range + BODY.width / 2);
        const box = bodyBox(foe);
        const inX = f.facing === 1
          ? reach >= box.x && f.x <= box.x + box.w
          : reach <= box.x + box.w && f.x >= box.x;
        const inY = f.y - 150 < box.y + box.h && f.y > box.y;
        if (inX && inY) {
          f.hasHit = true;
          foe.lastHitstun = m.hitstun;
          applyHit(f, foe, m, null);
        }
      }
      if (f.moveT >= m.startup + m.active + m.recover) {
        f.state = 'idle';
        f.stateT = 0;
        f.move = null;
      }
    } else {
      // Free: walk, jump, block, or start a move.
      f.blocking = Boolean(pad.block) && f.onGround;
      if (f.blocking) {
        f.state = 'block';
        f.vx = 0;
      } else if (pad.jab) {
        startMove(f, 'jab');
      } else if (pad.kick) {
        startMove(f, 'kick');
      } else if (pad.blast) {
        startMove(f, 'blast');
      } else {
        let dir = 0;
        if (pad.left) dir -= 1;
        if (pad.right) dir += 1;
        f.vx = dir * f.def.speed;
        f.state = dir !== 0 ? 'walk' : 'idle';
        if (pad.jump && f.onGround) {
          f.vy = -f.def.jump;
          f.onGround = false;
          f.state = 'jump';
          world.emit('jump', { by: f.def.id });
        }
      }
    }
    // Gravity and floor.
    if (!f.onGround || f.vy !== 0) {
      f.vy += GRAVITY * dt;
      f.y += f.vy * dt;
      if (f.y >= GROUND_Y) {
        f.y = GROUND_Y;
        f.vy = 0;
        f.onGround = true;
        if (f.state === 'jump') {
          f.state = 'idle';
          f.stateT = 0;
        }
      }
    }
    f.x += f.vx * dt;
    if (f.x < ARENA.left + BODY.width / 2) f.x = ARENA.left + BODY.width / 2;
    if (f.x > ARENA.right - BODY.width / 2) f.x = ARENA.right - BODY.width / 2;
  }

  world.step = (dt, pad0, pad1) => {
    world.time += dt;
    world.phaseT += dt;
    const [a, b] = world.fighters;
    if (world.phase === PHASE_INTRO) {
      if (world.phaseT >= INTRO_LEN) {
        world.phase = PHASE_FIGHT;
        world.phaseT = 0;
        world.banner = 'FIGHT!';
        world.emit('fight', {});
      }
      return;
    }
    if (world.phase === PHASE_ROUND_END) {
      for (const f of world.fighters) stepFighter(f, f === a ? b : a, {
        left: false, right: false, jump: false, block: false,
        jab: false, kick: false, blast: false,
      }, dt);
      if (world.phaseT >= ROUND_END_LEN) {
        if (world.roundWinner && world.roundWinner.roundsWon >= ROUNDS_TO_WIN) {
          endMatch();
        } else {
          world.round += 1;
          world.startRound();
        }
      }
      return;
    }
    if (world.phase === PHASE_MATCH_END) return;
    // PHASE_FIGHT
    world.timer -= dt;
    if (world.timer <= 0) {
      world.timer = 0;
      const winner = a.hp === b.hp ? null : (a.hp > b.hp ? a : b);
      if (winner) {
        const loser = winner === a ? b : a;
        endRound(winner, loser, true);
      } else {
        // A drawn round: replay it, nobody scores.
        world.phase = PHASE_ROUND_END;
        world.phaseT = 0;
        world.roundWinner = null;
        world.timeUp = true;
        world.banner = 'DRAW';
        world.emit('draw', {});
      }
      return;
    }
    const p0 = a.cpu ? cpuPad(a, b) : pad0;
    const p1 = b.cpu ? cpuPad(b, a) : pad1;
    stepFighter(a, b, p0, dt);
    if (world.phase !== PHASE_FIGHT) return; // a KO in a's step ends the round
    stepFighter(b, a, p1, dt);
    // Projectiles.
    for (const p of world.projectiles) {
      if (p.dead) continue;
      p.x += p.vx * dt;
      if (rng() < 0.6) {
        world.particles.push({
          x: p.x - Math.sign(p.vx) * 14, y: p.y + (rng() - 0.5) * 10,
          vx: -Math.sign(p.vx) * 40, vy: (rng() - 0.5) * 40,
          life: 0.25, max: 0.25,
          color: p.kind === 'kael' ? '#ff8a3d' : '#7fe7ff',
          size: 3 + rng() * 3,
        });
      }
      const foe = p.owner === a ? b : a;
      const box = bodyBox(foe);
      if (foe.state !== 'ko' && p.x > box.x - 8 && p.x < box.x + box.w + 8
        && p.y > box.y && p.y < box.y + box.h) {
        p.dead = true;
        foe.lastHitstun = MOVES.blast.hitstun;
        applyHit(p.owner, foe, MOVES.blast, p);
      } else if (p.x < ARENA.left - 40 || p.x > ARENA.right + 40) {
        p.dead = true;
      }
    }
    world.projectiles = world.projectiles.filter((p) => !p.dead);
    // Particles.
    for (const pt of world.particles) {
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 500 * dt;
    }
    world.particles = world.particles.filter((pt) => pt.life > 0);
    // Ambient embers drifting up over the arena, seeded and steady.
    if (world.particles.length < 60 && rng() < 0.25) {
      world.particles.push({
        x: ARENA.left + rng() * (ARENA.right - ARENA.left),
        y: GROUND_Y + 4,
        vx: (rng() - 0.5) * 12,
        vy: -28 - rng() * 30,
        life: 2.5,
        max: 2.5,
        color: rng() < 0.5 ? '#ff9a4d' : '#ffd27f',
        size: 1.5 + rng() * 2,
        ember: true,
      });
    }
  };

  world.cpuPad = cpuPad;
  world.startRound();
  return world;
}

export { STEP };
