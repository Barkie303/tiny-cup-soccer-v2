// Staged frames for ?shot=start|play|end. Every scene builds a genuine
// match state, then drives it with scripted inputs, so screenshots show
// honest gameplay and repeat exactly under the same seed: the bracket
// title poised for kickoff, a late rainy surge locked at two apiece
// with the full HUD lit, and a final settled from the spot beneath
// the trophy and its shootout card.
import { PITCH, STEP, TEAM } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const IDLE = {
  dx: 0, dy: 0, sprint: false, pass: false, clickPass: false, through: false,
  shootHeld: false, shootReleased: false, switchPlayer: false,
  mouseX: 0, mouseY: 0, mouseActive: false,
};

function place(p, x, y, face) {
  p.x = x; p.y = y; p.vx = 0; p.vy = 0;
  if (face !== undefined) p.face = face;
}

function stagePlay(world) {
  world.reset();
  const state = world.state;
  state.score = [2, 2];
  state.clock = 78.4;
  state.phase = 'play';
  state.stats.shots = [7, 6];
  state.stats.onTarget = [4, 3];
  state.stats.poss = [52, 48];
  state.stats.momentum = 0.58;
  state.commentary = 'Milo drives at the penguin line — the final is on a knife edge!';
  const fw = world.playerOf(TEAM.MAR, 4);
  place(fw, PITCH.right - 300, PITCH.cy - 30, 0);
  place(world.playerOf(TEAM.MAR, 3), PITCH.cx + 70, PITCH.cy + 96, 0);
  place(world.playerOf(TEAM.MAR, 1), PITCH.left + 210, PITCH.cy - 110, 0);
  place(world.playerOf(TEAM.MAR, 2), PITCH.left + 230, PITCH.cy + 120, 0);
  place(world.playerOf(TEAM.PEN, 0), PITCH.right - 16, PITCH.cy + 58, Math.PI);
  place(world.playerOf(TEAM.PEN, 1), PITCH.right - 120, PITCH.cy + 98, Math.PI);
  place(world.playerOf(TEAM.PEN, 2), PITCH.right - 165, PITCH.cy - 118, Math.PI);
  place(world.playerOf(TEAM.PEN, 3), PITCH.cx + 190, PITCH.cy - 66, Math.PI);
  place(world.playerOf(TEAM.PEN, 4), PITCH.cx - 30, PITCH.cy + 46, Math.PI);
  state.ball.owner = fw;
  state.ball.x = fw.x + 23;
  state.ball.y = fw.y;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.controlled = fw;
  for (let i = 0; i < 34; i += 1) {
    world.step(STEP, { ...IDLE, dx: 1, dy: -0.35, sprint: true, shootHeld: i >= 12 });
  }
  world.step(STEP, { ...IDLE, dx: 1, dy: -0.35, sprint: true, shootReleased: true });
  for (let i = 0; i < 2; i += 1) world.step(STEP, { ...IDLE, dx: 1, sprint: true });
  return { screen: SCREEN_PLAY, time: state.time };
}

function stageEnd(world) {
  world.reset();
  const state = world.state;
  state.score = [2, 2];
  state.clock = 90;
  state.stats.shots = [9, 8];
  state.stats.onTarget = [5, 4];
  state.stats.poss = [54, 46];
  state.stats.momentum = 0.4;
  world.startShootout();
  state.shootout.kicks = [[true, true, false, true, true], [true, false, true, true, false]];
  state.shootout.winner = TEAM.MAR;
  state.shootout.stage = 'result';
  state.shootout.lastResult = 'GOAL!';
  state.phase = 'over';
  state.ball.owner = null;
  for (const p of state.players) p.celebrate = p.team === TEAM.MAR;
  world.spawnConfetti(PITCH.cx, PITCH.cy - 90);
  world.spawnConfetti(PITCH.cx - 220, PITCH.cy - 40);
  for (let i = 0; i < 26; i += 1) world.step(STEP, IDLE);
  return { screen: SCREEN_OVER, time: 2.5 };
}

/** Pose `world` for the requested still and hand back its screen and clock. */
export function stageShot(name, world) {
  if (name === 'play') return stagePlay(world);
  if (name === 'end') return stageEnd(world);
  world.toTitle();
  for (let i = 0; i < 30; i += 1) world.step(STEP, IDLE);
  return { screen: SCREEN_TITLE, time: 2.5 };
}
