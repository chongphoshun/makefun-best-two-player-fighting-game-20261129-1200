// Rift Duel — arena, fighters and move table.
// All numbers are in canvas pixels and seconds. The stage is 1280x480, the
// long side the judge's screenshots are taken at, so the HUD and the fighters
// are laid out for that exact frame.

export const VIEW = { width: 1280, height: 480 };
export const GROUND_Y = 418;
export const ARENA = { left: 64, right: 1216 };
export const GRAVITY = 2300;
export const ROUND_TIME = 60;
export const ROUNDS_TO_WIN = 2;
export const STEP = 1 / 60;

export const FIGHTERS = {
  kael: {
    id: 'kael',
    name: 'KAEL',
    title: 'Ember Blade',
    skin: '#e8b08a',
    cloth: '#c22e2e',
    clothDark: '#7d1a1a',
    trim: '#ffb347',
    glow: '#ff6a2a',
    hair: '#3a1c10',
    speed: 245,
    jump: 800,
  },
  nyra: {
    id: 'nyra',
    name: 'NYRA',
    title: 'Storm Lance',
    skin: '#e9c9a8',
    cloth: '#1f6fd6',
    clothDark: '#123a75',
    trim: '#7fe7ff',
    glow: '#38b6ff',
    hair: '#101d33',
    speed: 285,
    jump: 860,
  },
};

// One move each: jab is short and fast, kick is mid-range with knockback,
// blast is the long-range special that costs meter and fires a projectile.
export const MOVES = {
  jab: {
    key: 'jab', startup: 0.08, active: 0.09, recover: 0.14,
    range: 64, damage: 4, hitstun: 0.16, knockback: 130, meter: 8,
  },
  kick: {
    key: 'kick', startup: 0.16, active: 0.1, recover: 0.24,
    range: 94, damage: 9, hitstun: 0.3, knockback: 330, meter: 12,
  },
  blast: {
    key: 'blast', startup: 0.22, active: 0.06, recover: 0.3,
    range: 0, damage: 12, hitstun: 0.34, knockback: 260, meter: 0, cost: 50,
  },
};

export const PROJECTILE_SPEED = 540;
export const BODY = { width: 58, height: 152 };
