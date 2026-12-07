// Every tuning number and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule
// below depends on the screen size. Penalty Kings adds match weather, a
// tournament bracket and a best-of-five shootout on top of the 5v5 final.

export const FIELD = { width: 1280, height: 720 };

/** The pitch rectangle inside the stands; goals sit just outside its lines. */
export const PITCH = { left: 110, top: 118, width: 1060, height: 500 };
PITCH.right = PITCH.left + PITCH.width;
PITCH.bottom = PITCH.top + PITCH.height;
PITCH.cx = PITCH.left + PITCH.width / 2;
PITCH.cy = PITCH.top + PITCH.height / 2;

/** Goal mouth height and how deep the net box reaches behind the line. */
export const GOAL = { mouth: 150, depth: 30, post: 5 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** A match lasts 90 real seconds, shown on the clock as 90 minutes. */
export const MATCH_SECONDS = 90;

export const PLAYER_R = 16;
export const BALL_R = 10;

export const SPEED = {
  run: 238,
  sprint: 348,
  dribble: 0.86,
  ai: 224,
  aiChase: 252,
  keeper: 310,
  lateBoost: 1.16,
};

export const KICK = {
  pass: 560,
  through: 720,
  shootMin: 520,
  shootMax: 1040,
  chargeSeconds: 0.75,
  friction: 300,
  frictionWet: 165,
  bounce: 0.62,
  bounceWet: 0.78,
};

export const STAMINA = { max: 1, drain: 0.34, regen: 0.22 };

/** Match weather: rain slicks the ball and splashes off boots. */
export const WEATHER = {
  id: 'rain',
  label: 'RAIN 14°C',
  detail: 'Wet pitch — the ball skids faster',
  drops: 150,
  puddles: 9,
};

/** The road to tonight: shown on the title screen as a bracket. */
export const BRACKET = [
  { round: 'QUARTERFINAL', home: 'MARMOTS', away: 'OTTERS', score: '2–0' },
  { round: 'SEMIFINAL', home: 'MARMOTS', away: 'FOXES', score: '3–2' },
  { round: 'FINAL', home: 'MARMOTS', away: 'PENGUINS', score: 'TONIGHT' },
];

/** Shootout: five kicks each, then sudden death if still level. */
export const SHOOTOUT = { rounds: 5, aimPeriod: 1.15, keeperGuess: 0.34 };

/** Team indices: 0 = Marmots (attack right), 1 = Penguins (attack left). */
export const TEAM = {
  MAR: 0,
  PEN: 1,
  names: ['MARMOTS', 'PENGUINS'],
  short: ['MAR', 'PEN'],
};

/** Scorer names for the goal banner and the shootout card. */
export const ROSTER = [
  ['Nils', 'Bruno', 'Kiko', 'Tomas', 'Milo'],
  ['Pip', 'Waddles', 'Sleet', 'Frost', 'Captain Beak'],
];

/**
 * Formation as fractions of the pitch for the team attacking right:
 * a keeper, two backs, a midfielder and a striker. The other team mirrors it.
 */
export const FORMATION = [
  { role: 'GK', fx: 0.03, fy: 0.5, num: 1 },
  { role: 'DF', fx: 0.2, fy: 0.26, num: 4 },
  { role: 'DF', fx: 0.2, fy: 0.74, num: 5 },
  { role: 'MF', fx: 0.38, fy: 0.5, num: 8 },
  { role: 'FW', fx: 0.46, fy: 0.5, num: 9 },
];

export const PALETTE = {
  backdrop: '#0d1526',
  stand: '#16233f',
  standDark: '#101b31',
  banner: '#ffd94d',
  grassA: '#3f9e4d',
  grassB: '#379245',
  wetSheen: 'rgba(140,190,255,0.10)',
  puddle: 'rgba(150,200,255,0.28)',
  rain: 'rgba(190,220,255,0.55)',
  line: 'rgba(255,255,255,0.92)',
  mar: '#e8813a',
  marDark: '#b85c1e',
  marBelly: '#f7e3c3',
  pen: '#22304d',
  penBelly: '#f4f8ff',
  penBeak: '#ffb03a',
  ball: '#ffffff',
  ballMark: '#26324a',
  panel: 'rgba(13,21,38,0.88)',
  text: '#f2f6ff',
  muted: '#a9b8d4',
  gold: '#ffd94d',
  accent: '#57d9a3',
  sky: '#6cb8ff',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const CROWD_COLOURS = ['#ffd94d', '#ff7a59', '#57d9a3', '#6cb8ff', '#f4f8ff', '#ff9fd0', '#e8813a'];
