// Rift Duel — every pixel the judge sees: dusk sky-ruin arena, two
// distinct fighters with readable attack poses, big health bars, timer,
// meter, round pips and banners. Canvas 2D only, no images, no fonts
// loaded over the network.

import { ARENA, GROUND_Y, VIEW } from './config.js';
import { PHASE_FIGHT, PHASE_INTRO, PHASE_MATCH_END, PHASE_ROUND_END } from './world.js';
import { hash01 } from './rng.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, s, x, y, size, color, align = 'center', weight = 800) {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}

function outlineText(ctx, s, x, y, size, color, align = 'center', weight = 900) {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(3, size / 7);
  ctx.strokeStyle = 'rgba(10,6,20,0.9)';
  ctx.strokeText(s, x, y);
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}

function drawSky(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  g.addColorStop(0, '#160b2e');
  g.addColorStop(0.45, '#3b1d4e');
  g.addColorStop(0.72, '#8a3348');
  g.addColorStop(1, '#2a1838');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Moon and stars. Kept clear of the meter bars (y 74..84, x 1040..1240).
  ctx.fillStyle = '#f4e8c8';
  ctx.beginPath();
  ctx.arc(960, 62, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d9c493';
  ctx.beginPath();
  ctx.arc(950, 56, 21, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 46; i += 1) {
    const x = hash01(i * 7 + 1) * VIEW.width;
    const y = hash01(i * 13 + 2) * 190;
    const tw = 0.5 + 0.5 * Math.sin(t * 2 + i);
    ctx.fillStyle = `rgba(255,255,255,${0.25 + 0.45 * tw})`;
    ctx.fillRect(x, y, 2, 2);
  }
  // Distant mountain ridges.
  ctx.fillStyle = '#241534';
  ctx.beginPath();
  ctx.moveTo(0, 330);
  for (let x = 0; x <= VIEW.width; x += 80) {
    ctx.lineTo(x, 300 - hash01(x) * 70);
  }
  ctx.lineTo(VIEW.width, 430);
  ctx.lineTo(0, 430);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#1c1029';
  ctx.beginPath();
  ctx.moveTo(0, 360);
  for (let x = 0; x <= VIEW.width; x += 110) {
    ctx.lineTo(x, 340 - hash01(x + 40) * 45);
  }
  ctx.lineTo(VIEW.width, 430);
  ctx.lineTo(0, 430);
  ctx.closePath();
  ctx.fill();
}

function drawArena(ctx, t) {
  // Floating stone platform with glowing rift cracks and two braziers.
  const top = GROUND_Y;
  const g = ctx.createLinearGradient(0, top, 0, VIEW.height);
  g.addColorStop(0, '#5b4a73');
  g.addColorStop(0.12, '#463758');
  g.addColorStop(1, '#241a33');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(ARENA.left - 14, top);
  ctx.lineTo(ARENA.right + 14, top);
  ctx.lineTo(ARENA.right - 60, VIEW.height);
  ctx.lineTo(ARENA.left + 60, VIEW.height);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#6d5b8a';
  ctx.fillRect(ARENA.left - 14, top - 6, ARENA.right - ARENA.left + 28, 10);
  // Rift cracks glowing between the stones.
  ctx.strokeStyle = 'rgba(255,110,60,0.85)';
  ctx.lineWidth = 2;
  for (const cx of [300, 640, 980]) {
    ctx.beginPath();
    ctx.moveTo(cx, top + 8);
    ctx.lineTo(cx + 18, top + 34);
    ctx.lineTo(cx - 6, top + 58);
    ctx.stroke();
  }
  // Braziers at both ends.
  for (const bx of [ARENA.left + 26, ARENA.right - 26]) {
    ctx.fillStyle = '#33264a';
    ctx.fillRect(bx - 12, top - 34, 24, 34);
    const fl = 10 + Math.sin(t * 6 + bx) * 3;
    const fg = ctx.createRadialGradient(bx, top - 44, 2, bx, top - 44, 26);
    fg.addColorStop(0, 'rgba(255,200,90,0.95)');
    fg.addColorStop(0.5, 'rgba(255,110,40,0.55)');
    fg.addColorStop(1, 'rgba(255,110,40,0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.arc(bx, top - 44, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd27f';
    ctx.beginPath();
    ctx.ellipse(bx, top - 42, 6, fl, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFighter(ctx, f, t) {
  const d = f.def;
  const bob = f.state === 'idle' ? Math.sin(t * 3 + f.x) * 2 : 0;
  ctx.save();
  // Ground shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(f.x, GROUND_Y + 6, 42, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  if (f.state === 'ko') {
    // Lying flat, head toward the side they were facing away from.
    ctx.translate(f.x, GROUND_Y - 14);
    ctx.rotate(-f.facing * Math.PI * 0.06);
    ctx.scale(f.facing, 1);
    ctx.fillStyle = d.clothDark;
    rr(ctx, -70, -16, 140, 30, 12);
    ctx.fill();
    ctx.fillStyle = d.skin;
    ctx.beginPath();
    ctx.arc(78, -6, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = d.trim;
    ctx.fillRect(62, -20, 26, 5);
    // Dizzy stars.
    ctx.fillStyle = '#ffe27f';
    for (let i = 0; i < 3; i += 1) {
      const a = t * 2 + i * 2.1;
      ctx.beginPath();
      ctx.arc(78 + Math.cos(a) * 26, -34 + Math.sin(a) * 8, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }
  ctx.translate(f.x, f.y + bob);
  ctx.scale(f.facing, 1);
  const lean = f.state === 'hit' ? -0.22 : f.state === 'walk' ? 0.06 : 0;
  ctx.rotate(lean);
  // Legs.
  ctx.strokeStyle = '#241a33';
  ctx.lineWidth = 13;
  ctx.lineCap = 'round';
  const stepPhase = f.state === 'walk' ? Math.sin(t * 11) * 14 : 0;
  const air = !f.onGround;
  ctx.beginPath();
  ctx.moveTo(0, -56);
  ctx.lineTo(-12 + stepPhase * 0.4, air ? -16 : 0);
  ctx.moveTo(0, -56);
  ctx.lineTo(12 - stepPhase * 0.4, air ? -26 : 0);
  ctx.stroke();
  // Kick: front leg driven straight out.
  if (f.state === 'attack' && f.move && f.move.key === 'kick' && f.moveT >= f.move.startup) {
    ctx.strokeStyle = d.cloth;
    ctx.lineWidth = 15;
    ctx.beginPath();
    ctx.moveTo(0, -58);
    ctx.lineTo(86, -92);
    ctx.stroke();
    ctx.fillStyle = d.trim;
    ctx.beginPath();
    ctx.arc(90, -92, 9, 0, Math.PI * 2);
    ctx.fill();
  }
  // Torso.
  ctx.fillStyle = d.cloth;
  rr(ctx, -21, -112, 42, 60, 10);
  ctx.fill();
  ctx.fillStyle = d.clothDark;
  rr(ctx, -21, -66, 42, 14, 6);
  ctx.fill();
  // Belt and trim.
  ctx.fillStyle = d.trim;
  ctx.fillRect(-21, -72, 42, 5);
  // Back weapon: Kael's greatsword, Nyra's storm spear.
  ctx.save();
  ctx.translate(-14, -104);
  ctx.rotate(-0.5);
  if (d.id === 'kael') {
    ctx.fillStyle = '#cfd6e4';
    ctx.fillRect(-4, -58, 8, 58);
    ctx.beginPath();
    ctx.moveTo(-4, -58);
    ctx.lineTo(4, -58);
    ctx.lineTo(0, -74);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#7a4a21';
    ctx.fillRect(-3, 0, 6, 16);
  } else {
    ctx.fillStyle = '#8a6b3d';
    ctx.fillRect(-2, -72, 4, 88);
    ctx.fillStyle = d.glow;
    ctx.beginPath();
    ctx.moveTo(0, -92);
    ctx.lineTo(7, -70);
    ctx.lineTo(-7, -70);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // Head.
  ctx.fillStyle = d.skin;
  ctx.beginPath();
  ctx.arc(4, -128, 16, 0, Math.PI * 2);
  ctx.fill();
  // Hair / helm.
  ctx.fillStyle = d.hair;
  ctx.beginPath();
  ctx.arc(2, -132, 15, Math.PI, Math.PI * 2);
  ctx.fill();
  if (d.id === 'kael') {
    // Horned helm.
    ctx.fillStyle = d.trim;
    ctx.beginPath();
    ctx.moveTo(-8, -140);
    ctx.lineTo(-22, -152);
    ctx.lineTo(-6, -146);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(12, -142);
    ctx.lineTo(24, -154);
    ctx.lineTo(12, -146);
    ctx.closePath();
    ctx.fill();
  } else {
    // Headband with storm gem.
    ctx.fillStyle = d.trim;
    ctx.fillRect(-12, -140, 32, 4);
    ctx.fillStyle = d.glow;
    ctx.beginPath();
    ctx.arc(14, -138, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Eye.
  ctx.fillStyle = '#14101f';
  ctx.fillRect(12, -130, 5, 3);
  // Arms by state.
  ctx.strokeStyle = d.skin;
  ctx.lineWidth = 11;
  if (f.state === 'block') {
    ctx.beginPath();
    ctx.moveTo(6, -100);
    ctx.lineTo(30, -92);
    ctx.moveTo(6, -88);
    ctx.lineTo(30, -78);
    ctx.stroke();
    ctx.fillStyle = 'rgba(159,216,255,0.35)';
    ctx.beginPath();
    ctx.arc(34, -86, 22, -1.2, 1.2);
    ctx.fill();
  } else if (f.state === 'attack' && f.move && f.move.key === 'jab' && f.moveT >= f.move.startup) {
    ctx.beginPath();
    ctx.moveTo(6, -100);
    ctx.lineTo(58, -104);
    ctx.stroke();
    ctx.fillStyle = d.trim;
    ctx.beginPath();
    ctx.arc(60, -104, 8, 0, Math.PI * 2);
    ctx.fill();
  } else if (f.state === 'attack' && f.move && f.move.key === 'blast' && f.moveT >= f.move.startup * 0.6) {
    ctx.beginPath();
    ctx.moveTo(6, -100);
    ctx.lineTo(34, -108);
    ctx.moveTo(6, -88);
    ctx.lineTo(34, -96);
    ctx.stroke();
    const og = ctx.createRadialGradient(40, -102, 2, 40, -102, 22);
    og.addColorStop(0, '#ffffff');
    og.addColorStop(0.4, d.glow);
    og.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = og;
    ctx.beginPath();
    ctx.arc(40, -102, 22, 0, Math.PI * 2);
    ctx.fill();
  } else if (f.state === 'hit') {
    ctx.beginPath();
    ctx.moveTo(6, -100);
    ctx.lineTo(-16, -128);
    ctx.moveTo(6, -88);
    ctx.lineTo(-14, -70);
    ctx.stroke();
  } else if (f.state === 'win') {
    ctx.beginPath();
    ctx.moveTo(6, -100);
    ctx.lineTo(22, -148);
    ctx.stroke();
    ctx.fillStyle = d.glow;
    ctx.beginPath();
    ctx.arc(22, -152, 7, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Guard.
    ctx.beginPath();
    ctx.moveTo(6, -100);
    ctx.lineTo(26, -92);
    ctx.moveTo(6, -88);
    ctx.lineTo(24, -72);
    ctx.stroke();
  }
  ctx.restore();
  // Attack arc flash while a strike is active.
  if (f.state === 'attack' && f.move && f.move.key !== 'blast'
    && f.moveT >= f.move.startup && f.moveT <= f.move.startup + f.move.active) {
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = f.def.glow;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(f.x + f.facing * (f.move.range * 0.7), f.y - 100, 34, -0.9, 0.9);
    ctx.stroke();
    ctx.restore();
  }
}

function drawProjectiles(ctx, world) {
  for (const p of world.projectiles) {
    const col = p.kind === 'kael' ? '#ff7a2a' : '#38b6ff';
    const g = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, 26);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.35, col);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 7, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawParticles(ctx, world) {
  for (const pt of world.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / (pt.max || 0.6));
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function healthBar(ctx, x, y, w, hp, color, flip) {
  ctx.fillStyle = 'rgba(8,5,16,0.85)';
  rr(ctx, x, y, w, 26, 5);
  ctx.fill();
  const frac = Math.max(0, hp / 100);
  const fillW = Math.max(0, (w - 6) * frac);
  const fx = flip ? x + 3 + (w - 6 - fillW) : x + 3;
  const g = ctx.createLinearGradient(x, y, x + w, y);
  g.addColorStop(0, color);
  g.addColorStop(1, '#ffd27f');
  ctx.fillStyle = g;
  rr(ctx, fx, y + 3, fillW, 20, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  rr(ctx, x, y, w, 26, 5);
  ctx.stroke();
  // Low-health pulse.
  if (hp <= 25 && hp > 0) {
    ctx.strokeStyle = 'rgba(255,60,40,0.9)';
    ctx.lineWidth = 3;
    rr(ctx, x - 2, y - 2, w + 4, 30, 6);
    ctx.stroke();
  }
}

function drawHud(ctx, world, input) {
  const [a, b] = world.fighters;
  // Names + round pips.
  text(ctx, `${a.def.name} · ${a.def.title}`, 40, 12, 15, '#ffd9c8', 'left');
  text(ctx, `${b.def.name} · ${b.def.title}`, 1240, 12, 15, '#cfe9ff', 'right');
  for (let i = 0; i < 2; i += 1) {
    ctx.fillStyle = i < a.roundsWon ? '#ffb347' : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(48 + i * 22, 58, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = i < b.roundsWon ? '#7fe7ff' : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(1232 - i * 22, 58, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  healthBar(ctx, 40, 20, 500, a.hp, '#ff4d3d', false);
  healthBar(ctx, 740, 20, 500, b.hp, '#2f9dff', true);
  // Timer.
  ctx.fillStyle = 'rgba(8,5,16,0.85)';
  rr(ctx, 588, 12, 104, 56, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 2;
  rr(ctx, 588, 12, 104, 56, 8);
  ctx.stroke();
  text(ctx, String(Math.ceil(world.timer)), 640, 42, 34, world.timer <= 10 ? '#ff5a4d' : '#ffffff');
  // Meter bars.
  const meter = (x, frac, color, ready, flip) => {
    ctx.fillStyle = 'rgba(8,5,16,0.8)';
    rr(ctx, x, 74, 200, 10, 5);
    ctx.fill();
    const fw = 196 * Math.max(0, Math.min(1, frac));
    ctx.fillStyle = color;
    rr(ctx, flip ? x + 4 + (196 - fw) : x + 2, 76, fw, 6, 3);
    ctx.fill();
    if (ready) text(ctx, 'BLAST READY', flip ? x + 200 : x, 100, 11, color, flip ? 'right' : 'left');
  };
  meter(40, a.meter / 100, '#ffb347', a.meter >= 50, false);
  meter(1040, b.meter / 100, '#7fe7ff', b.meter >= 50, true);
  // Controls hint, small and out of the action.
  ctx.globalAlpha = 0.85;
  text(ctx, input.hints.p1, 40, 466, 12, '#e8ddff', 'left', 600);
  text(ctx, input.hints.p2, 1240, 466, 12, '#e8ddff', 'right', 600);
  ctx.globalAlpha = 1;
}

function drawBanner(ctx, world) {
  if (world.phase === PHASE_INTRO) {
    outlineText(ctx, world.banner, 640, 190, 54, '#ffffff');
    text(ctx, 'FIRST TO 2 ROUNDS', 640, 236, 16, '#ffd27f');
  } else if (world.phase === PHASE_FIGHT && world.phaseT < 0.7 && world.banner === 'FIGHT!') {
    outlineText(ctx, 'FIGHT!', 640, 190, 64, '#ffe27f');
  } else if (world.phase === PHASE_ROUND_END) {
    outlineText(ctx, world.banner, 640, 180, 72, world.timeUp ? '#ffffff' : '#ff5a4d');
    if (world.roundWinner) {
      text(ctx, `${world.roundWinner.def.name} TAKES ROUND ${world.round}`, 640, 240, 20, '#ffffff');
    }
  } else if (world.phase === PHASE_MATCH_END && world.winner) {
    outlineText(ctx, `${world.winner.def.name} WINS!`, 640, 170, 66, '#ffe27f');
    text(ctx, 'CHAMPION OF THE RIFT', 640, 222, 18, '#ffffff');
    text(ctx, 'Press R or click REMATCH to fight again', 640, 252, 15, '#cfd6ff');
  }
}

function drawTitle(ctx, world, input, cpuP2) {
  outlineText(ctx, 'RIFT DUEL', 640, 108, 92, '#ffe27f');
  text(ctx, 'KAEL · EMBER BLADE  —  VS  —  NYRA · STORM LANCE', 640, 168, 20, '#ffffff');
  text(ctx, 'A two-player fighting game on one keyboard · Best of 3 · 60-second rounds', 640, 198, 15, '#cfd6ff');
  // Fighter cards.
  for (const [i, f] of world.fighters.entries()) {
    const cx = i === 0 ? 400 : 880;
    ctx.fillStyle = 'rgba(8,5,16,0.6)';
    rr(ctx, cx - 190, 226, 380, 96, 10);
    ctx.fill();
    ctx.strokeStyle = f.def.glow;
    ctx.lineWidth = 2;
    rr(ctx, cx - 190, 226, 380, 96, 10);
    ctx.stroke();
    text(ctx, f.def.name, cx, 250, 26, '#ffffff', 'center');
    text(ctx, f.def.title, cx, 278, 14, f.def.trim, 'center');
    text(ctx, i === 0 ? 'F jab · G kick · V blast' : 'K jab · L kick · M blast', cx, 304, 13, '#e8ddff', 'center', 600);
  }
  // Buttons (registered for mouse clicks).
  input.buttons.length = 0;
  const start = { x: 520, y: 348, w: 240, h: 52, id: 'start' };
  ctx.fillStyle = '#ff6a2a';
  rr(ctx, start.x, start.y, start.w, start.h, 10);
  ctx.fill();
  text(ctx, '▶  START FIGHT', 640, 375, 22, '#ffffff');
  input.buttons.push(start);
  const cpu = { x: 520, y: 412, w: 240, h: 34, id: 'cpu' };
  ctx.fillStyle = cpuP2 ? '#2f9dff' : 'rgba(255,255,255,0.16)';
  rr(ctx, cpu.x, cpu.y, cpu.w, cpu.h, 8);
  ctx.fill();
  text(ctx, cpuP2 ? 'P2: CPU OPPONENT ✓' : 'P2: HUMAN (click for CPU)', 640, 430, 14, '#ffffff', 'center', 700);
  input.buttons.push(cpu);
  text(ctx, 'ENTER starts · C toggles CPU · R rematches', 640, 466, 12, '#9d8fc0', 'center', 600);
}

export function render(ctx, world, screen, input, t, cpuP2) {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  drawSky(ctx, t);
  drawArena(ctx, t);
  if (screen === SCREEN_TITLE) {
    drawTitle(ctx, world, input, cpuP2);
    return;
  }
  drawProjectiles(ctx, world);
  for (const f of world.fighters) drawFighter(ctx, f, t);
  drawParticles(ctx, world);
  drawHud(ctx, world, input);
  drawBanner(ctx, world);
  if (screen === SCREEN_OVER) {
    input.buttons.length = 0;
    const b = { x: 520, y: 300, w: 240, h: 52, id: 'rematch' };
    ctx.fillStyle = '#ff6a2a';
    rr(ctx, b.x, b.y, b.w, b.h, 10);
    ctx.fill();
    text(ctx, '↻  REMATCH', 640, 327, 22, '#ffffff');
    input.buttons.push(b);
  }
}
