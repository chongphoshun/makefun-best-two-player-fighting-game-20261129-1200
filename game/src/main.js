// Rift Duel — boot and game loop. A fixed 60 Hz step drives the world;
// the page reads ?shot=<name>&seed=<n> to stage a deterministic screenshot
// scene instead of the title screen, and sets window.__shotReady once the
// staged frame has been drawn.

import { P1_KEYS, P2_KEYS, makeInput } from './input.js';
import { makeAudio } from './audio.js';
import { makeWorld, PHASE_MATCH_END, STEP } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, render } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || '1') || 1;

const input = makeInput();
const audio = makeAudio();
const world = makeWorld(seed);
world.fighters[1].cpu = false;
let screen = SCREEN_TITLE;
let cpuP2 = false;
let shotReady = false;

// Sounds unlock on the first gesture, as browsers require.
window.addEventListener('keydown', (e) => {
  audio.unlock();
  input.keyDown(e.code);
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) {
    e.preventDefault();
  }
  if (e.code === 'Enter' && screen === SCREEN_TITLE) startFight();
  if (e.code === 'KeyC' && screen === SCREEN_TITLE) toggleCpu();
  if (e.code === 'KeyR' && (screen === SCREEN_OVER || world.phase === PHASE_MATCH_END)) rematch();
});
window.addEventListener('keyup', (e) => input.keyUp(e.code));
canvas.addEventListener('pointerdown', (e) => {
  audio.unlock();
  const rect = canvas.getBoundingClientRect();
  const x = (e.clientX - rect.left) * (canvas.width / rect.width);
  const y = (e.clientY - rect.top) * (canvas.height / rect.height);
  const hit = input.click(x, y);
  if (hit === 'start') startFight();
  else if (hit === 'cpu') toggleCpu();
  else if (hit === 'rematch') rematch();
});

function toggleCpu() {
  cpuP2 = !cpuP2;
  world.fighters[1].cpu = cpuP2;
}

function startFight() {
  world.reset();
  world.fighters[1].cpu = cpuP2;
  screen = SCREEN_PLAY;
  audio.round();
}

function rematch() {
  world.reset();
  world.fighters[1].cpu = cpuP2;
  screen = SCREEN_PLAY;
  audio.round();
}

world.onEvent = (ev) => {
  if (shotName) return; // staged shots stay silent
  if (ev.kind === 'hit') {
    if (ev.move === 'kick') audio.kick();
    else audio.jab();
  } else if (ev.kind === 'block') audio.block();
  else if (ev.kind === 'blast') audio.blast();
  else if (ev.kind === 'jump') audio.jump();
  else if (ev.kind === 'ko') audio.ko();
  else if (ev.kind === 'match') audio.win();
  else if (ev.kind === 'round' || ev.kind === 'fight') audio.round();
};

if (shotName) {
  // Screenshot mode: no title screen, no sound, one staged frame.
  screen = stageShot(shotName, world).screen;
} else {
  screen = SCREEN_TITLE;
}

let last = performance.now();
let acc = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  acc += dt;
  let steps = 0;
  // A staged shot is a frozen frame: the simulation already ran to the
  // exact pose, so the loop must not step it forward before the capture.
  while (acc >= STEP && steps < 5 && !shotName) {
    if (screen === SCREEN_PLAY || screen === SCREEN_OVER) {
      world.step(STEP, input.pad(P1_KEYS), input.pad(P2_KEYS));
      if (world.phase === PHASE_MATCH_END && screen !== SCREEN_OVER) screen = SCREEN_OVER;
    }
    acc -= STEP;
    steps += 1;
  }
  if (steps === 5) acc = 0;
  input.endFrame();
  render(ctx, world, screen, input, now / 1000, cpuP2);
  if (shotName && !shotReady) {
    shotReady = true;
    window.__shotReady = true;
    document.title = 'shot-ready';
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
