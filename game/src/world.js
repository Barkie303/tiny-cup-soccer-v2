// Pure simulation core for the Tiny Cup final: no canvas, no DOM, just
// ten animals, one slippery ball and a ninety-second clock dressed up
// as ninety minutes. Players dribble, pass, thread through balls,
// shoot, tackle and dive; the wet surface stretches every skid, and
// the scoreboard feed keeps possession, attempts and momentum honest.
// A level score at the whistle hands the cup to a penalty shootout.
// Each fixed step returns event bits so sound stays the caller's job.
import { BALL_R, FORMATION, GOAL, KICK, MATCH_SECONDS, PITCH, PLAYER_R, ROSTER, SHOOTOUT, SPEED, STAMINA, TEAM, WEATHER } from './config.js';

export const EVENT_GOAL = 1;
export const EVENT_KICK = 2;
export const EVENT_PASS = 4;
export const EVENT_POST = 8;
export const EVENT_SAVE = 16;
export const EVENT_TACKLE = 32;
export const EVENT_WHISTLE = 64;
export const EVENT_OVER = 128;
export const EVENT_SHOOTOUT = 256;

const MOUTH_TOP = PITCH.cy - GOAL.mouth / 2;
const MOUTH_BOT = PITCH.cy + GOAL.mouth / 2;
const POSTS = [
  { x: PITCH.left, y: MOUTH_TOP }, { x: PITCH.left, y: MOUTH_BOT },
  { x: PITCH.right, y: MOUTH_TOP }, { x: PITCH.right, y: MOUTH_BOT },
];

function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
function len(x, y) { return Math.hypot(x, y); }

/** Formation anchor for one slot; the penguins simply mirror the marmots. */
function homeOf(team, slot) {
  const f = FORMATION[slot];
  const fx = team === TEAM.MAR ? f.fx : 1 - f.fx;
  return { x: PITCH.left + fx * PITCH.width, y: PITCH.top + f.fy * PITCH.height };
}

function attackX(team) { return team === TEAM.MAR ? PITCH.right : PITCH.left; }
function defendX(team) { return team === TEAM.MAR ? PITCH.left : PITCH.right; }

export function createWorld(random) {
  const players = [];
  for (let team = 0; team < 2; team += 1) {
    for (let slot = 0; slot < FORMATION.length; slot += 1) {
      const home = homeOf(team, slot);
      players.push({
        team, slot, role: FORMATION[slot].role, num: FORMATION[slot].num,
        name: ROSTER[team][slot],
        x: home.x, y: home.y, vx: 0, vy: 0, hx: home.x, hy: home.y,
        face: team === TEAM.MAR ? 0 : Math.PI,
        tackleCd: 0, holdTimer: 0, decideTimer: 0, celebrate: false, dive: 0,
      });
    }
  }
  const ball = {
    x: PITCH.cx, y: PITCH.cy, vx: 0, vy: 0, spin: 0,
    owner: null, lastTouch: TEAM.MAR, passTarget: null, trail: [],
  };
  // Standing water is placed once per match so skids feel fair, not random.
  const puddles = [];
  for (let i = 0; i < WEATHER.puddles; i += 1) {
    puddles.push({
      x: PITCH.left + 90 + random() * (PITCH.width - 180),
      y: PITCH.top + 60 + random() * (PITCH.height - 120),
      rx: 26 + random() * 44, ry: 8 + random() * 10,
    });
  }
  const state = {
    players, ball, puddles,
    score: [0, 0], clock: 0, time: 0,
    phase: 'title', phaseTimer: 0,
    controlled: players[4], charge: 0, stamina: STAMINA.max,
    confetti: [], splashes: [], lastScorer: -1, scorerName: '', kickPower: 0, tackleTimer: 0,
    switchTimer: 0, pickupLock: null, pickupLockTimer: 0, sprintHeld: false,
    stats: { poss: [0.5, 0.5], shots: [0, 0], onTarget: [0, 0], momentum: 0 },
    commentary: 'The floodlights hum over a soaked Tiny Cup final.',
    commentaryTimer: 6,
    shootout: null,
  };

  function playerOf(team, slot) { return players[team * 5 + slot]; }
  function keeperOf(team) { return playerOf(team, 0); }

  // One-line match ticker: the HUD shows it, the world only writes it.
  function say(line) {
    state.commentary = line;
    state.commentaryTimer = 5.5;
  }

  function placeFormation() {
    for (const p of players) {
      p.x = p.hx; p.y = p.hy; p.vx = 0; p.vy = 0;
      p.face = p.team === TEAM.MAR ? 0 : Math.PI;
      p.celebrate = false; p.dive = 0; p.tackleCd = 0;
    }
  }

  function setBall(x, y, owner) {
    ball.x = x; ball.y = y; ball.vx = 0; ball.vy = 0;
    ball.owner = owner; ball.passTarget = null; ball.trail.length = 0;
    if (owner) ball.lastTouch = owner.team;
  }

  function kickoff(team) {
    placeFormation();
    const fw = playerOf(team, 4);
    fw.x = PITCH.cx - (team === TEAM.MAR ? 26 : -26);
    fw.y = PITCH.cy;
    setBall(PITCH.cx, PITCH.cy, fw);
    state.phase = 'kickoff';
    state.phaseTimer = 0.8;
    state.charge = 0;
    if (team === TEAM.MAR) state.controlled = fw;
  }

  function reset() {
    state.score = [0, 0];
    state.clock = 0;
    state.stamina = STAMINA.max;
    state.confetti.length = 0;
    state.splashes.length = 0;
    state.lastScorer = -1;
    state.scorerName = '';
    state.stats = { poss: [0.5, 0.5], shots: [0, 0], onTarget: [0, 0], momentum: 0 };
    state.shootout = null;
    say('Marmots kick off under the lights — the cup is ninety seconds away.');
    kickoff(TEAM.MAR);
  }

  function toTitle() {
    placeFormation();
    setBall(PITCH.cx, PITCH.cy, null);
    state.score = [0, 0];
    state.clock = 0;
    state.phase = 'title';
    state.confetti.length = 0;
    state.shootout = null;
  }

  // Send the ball toward a point at a chosen pace, remembering who
  // struck it and who is meant to collect it. The kicker turns to
  // watch it go, and the strike registers on the power needle.
  function kickBall(tx, ty, speed, byPlayer, target) {
    const toX = tx - ball.x;
    const toY = ty - ball.y;
    const travel = Math.max(1, Math.hypot(toX, toY));
    ball.vx = (toX / travel) * speed;
    ball.vy = (toY / travel) * speed;
    ball.owner = null;
    ball.passTarget = target || null;
    ball.lastTouch = byPlayer.team;
    byPlayer.face = Math.atan2(toY, toX);
    state.kickPower = clamp(speed / KICK.shootMax, 0, 1);
  }

  // Where the carrier means to play it: held keys win, then the
  // pointer, then simply wherever the nose already points.
  function aimOf(p, input) {
    if (input && (input.dx !== 0 || input.dy !== 0)) {
      return { x: input.dx, y: input.dy };
    }
    if (input && input.mouseActive) {
      const offX = input.mouseX - p.x;
      const offY = input.mouseY - p.y;
      const off = Math.max(1, Math.hypot(offX, offY));
      return { x: offX / off, y: offY / off };
    }
    return { x: Math.cos(p.face), y: Math.sin(p.face) };
  }

  function doPass(p, input) {
    if (input && input.clickPass && input.mouseActive) {
      kickBall(input.mouseX, input.mouseY, clamp(dist(ball, { x: input.mouseX, y: input.mouseY }) * 1.5, 360, 640), p, null);
      return EVENT_PASS;
    }
    const aim = aimOf(p, input);
    let best = null;
    let bestScore = -Infinity;
    for (const mate of players) {
      if (mate.team !== p.team || mate === p || mate.role === 'GK') continue;
      const dx = mate.x - p.x;
      const dy = mate.y - p.y;
      const d = Math.max(1, len(dx, dy));
      const score = (dx / d) * aim.x + (dy / d) * aim.y - d * 0.0011;
      if (score > bestScore) { bestScore = score; best = mate; }
    }
    if (best === null) return 0;
    const lead = 0.32;
    kickBall(best.x + best.vx * lead, best.y + best.vy * lead,
      clamp(dist(ball, best) * 1.45, 380, 650), p, best);
    return EVENT_PASS;
  }

  /** Threaded pass: roll the ball into the lane the quickest runner attacks. */
  function doThrough(p, input) {
    const aim = aimOf(p, input);
    const dir = p.team === TEAM.MAR ? 1 : -1;
    let best = null;
    let bestScore = -Infinity;
    for (const mate of players) {
      if (mate.team !== p.team || mate === p || mate.role === 'GK') continue;
      const ahead = (mate.x - p.x) * dir;
      if (ahead < 20) continue;
      const score = ahead - Math.abs(mate.y - (p.y + aim.y * 160)) * 0.6;
      if (score > bestScore) { bestScore = score; best = mate; }
    }
    if (best === null) return doPass(p, input);
    const tx = best.x + dir * 120;
    const ty = clamp(best.y + best.vy * 0.4, PITCH.top + 30, PITCH.bottom - 30);
    kickBall(tx, ty, KICK.through, p, best);
    return EVENT_PASS;
  }

  function doShoot(p, power, input) {
    const gx = attackX(p.team) + (p.team === TEAM.MAR ? GOAL.depth : -GOAL.depth);
    let aimY = PITCH.cy;
    if (input && input.mouseActive && p.team === TEAM.MAR) {
      aimY = clamp(input.mouseY, MOUTH_TOP - 26, MOUTH_BOT + 26);
    } else if (input && p.team === TEAM.MAR) {
      aimY = PITCH.cy + input.dy * 58;
    } else {
      const gk = keeperOf(1 - p.team);
      aimY = gk.y < PITCH.cy ? MOUTH_BOT - 16 : MOUTH_TOP + 16;
    }
    aimY += (random() - 0.5) * (1 - power) * 22;
    const speed = KICK.shootMin + (KICK.shootMax - KICK.shootMin) * power;
    state.stats.shots[p.team] += 1;
    if (aimY > MOUTH_TOP && aimY < MOUTH_BOT) state.stats.onTarget[p.team] += 1;
    state.stats.momentum = clamp(state.stats.momentum + (p.team === TEAM.MAR ? 0.35 : -0.35), -1, 1);
    kickBall(gx, aimY, speed, p, null);
    return EVENT_KICK;
  }

  // Steering with soft feet: ease toward the target pace instead of
  // snapping to it, and only turn the head once the legs are moving.
  function moveToward(p, tx, ty, speed, dt) {
    const gapX = tx - p.x;
    const gapY = ty - p.y;
    const gap = Math.hypot(gapX, gapY);
    // Inside a boot's length of the mark, settle rather than orbit it.
    const cruising = gap > 4 ? speed * clamp(gap / 26, 0.25, 1) : 0;
    const goalVx = gap > 0.001 ? (gapX / gap) * cruising : 0;
    const goalVy = gap > 0.001 ? (gapY / gap) * cruising : 0;
    const settle = clamp(dt * 10, 0, 1);
    p.vx = p.vx + (goalVx - p.vx) * settle;
    p.vy = p.vy + (goalVy - p.vy) * settle;
    const pace = Math.hypot(p.vx, p.vy);
    if (pace > 24) p.face = Math.atan2(p.vy, p.vx);
  }

  /** Keeper brain: shadow the ball across the mouth, then rush a close carrier. */
  function keeperMove(p, dt) {
    const lineX = defendX(p.team) + (p.team === TEAM.MAR ? 17 : -17);
    const ballDist = Math.abs(ball.x - defendX(p.team));
    // Tracking fades with distance so far shots still leave a corner open.
    const track = clamp(1 - ballDist / 540, 0.24, 1);
    let ty = PITCH.cy + (ball.y - PITCH.cy) * track;
    ty = clamp(ty, MOUTH_TOP + 8, MOUTH_BOT - 8);
    let tx = lineX;
    // A carrier bearing down centrally gets met early, shrinking the target.
    if (ball.owner && ball.owner.team !== p.team && ballDist < 255) {
      tx = lineX + (p.team === TEAM.MAR ? 28 : -28);
      ty = clamp(ball.y, MOUTH_TOP + 10, MOUTH_BOT - 10);
    }
    const towardGoal = p.team === TEAM.MAR ? ball.vx < -160 : ball.vx > 160;
    if (ball.owner === null && towardGoal && ballDist < 300 && Math.abs(ball.vx) > 1) {
      const t = ballDist / Math.abs(ball.vx);
      ty = clamp(ball.y + ball.vy * t, MOUTH_TOP - 6, MOUTH_BOT + 6);
      p.dive = 1;
    } else if (p.dive > 0) p.dive = Math.max(0, p.dive - dt * 2.2);
    moveToward(p, tx, ty, SPEED.keeper, dt);
  }

  function nearestOf(team, point) {
    let best = null;
    let bestD = Infinity;
    for (const p of players) {
      if (p.team !== team || p.role === 'GK') continue;
      const d = dist(p, point || ball);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  }

  /** Closing stretch: chasers hurry, leaders protect what they hold. */
  function lateFactor(team) {
    if (state.clock < 68) return 1;
    const diff = state.score[team] - state.score[1 - team];
    // Level scores still quicken the chase, just without desperation.
    return diff < 0 ? SPEED.lateBoost : diff > 0 ? 0.965 : 1.075;
  }

  function penCarrierAI(p, dt) {
    p.decideTimer -= dt;
    const goalDist = Math.abs(p.x - PITCH.left);
    if (p.decideTimer <= 0) {
      p.decideTimer = 0.55 + random() * 0.6;
      const pressure = nearestOf(TEAM.MAR, p);
      if (goalDist < 330) return doShoot(p, 0.55 + random() * 0.4, null);
      if (pressure && dist(pressure, p) < 78 && random() < 0.62) {
        return random() < 0.3 ? doThrough(p, null) : doPass(p, null);
      }
    }
    const wiggle = Math.sin(state.time * 3.1 + p.slot) * 46;
    moveToward(p, PITCH.left + 40, clamp(PITCH.cy + wiggle, MOUTH_TOP + 20, MOUTH_BOT - 20),
      (SPEED.aiChase * SPEED.dribble + 26) * lateFactor(TEAM.PEN), dt);
    return 0;
  }

  function aiMove(p, dt) {
    if (p.role === 'GK') { keeperMove(p, dt); return 0; }
    if (ball.owner === p) {
      if (p.team === TEAM.PEN) return penCarrierAI(p, dt);
      p.decideTimer -= dt;
      if (p.decideTimer <= 0) { p.decideTimer = 0.8; return doPass(p, null); }
      moveToward(p, PITCH.right - 120, p.y, SPEED.ai * SPEED.dribble, dt);
      return 0;
    }
    const shiftX = (ball.x - PITCH.cx) * 0.34;
    const shiftY = (ball.y - PITCH.cy) * 0.22;
    const weHaveIt = ball.owner !== null && ball.owner.team === p.team;
    const loose = ball.owner === null;
    const chaseSpeed = SPEED.aiChase * lateFactor(p.team);
    if (ball.passTarget === p) {
      moveToward(p, ball.x + ball.vx * 0.18, ball.y + ball.vy * 0.18, chaseSpeed, dt);
      return 0;
    }
    if (loose && nearestOf(p.team) === p && p !== state.controlled) {
      moveToward(p, ball.x + ball.vx * 0.15, ball.y + ball.vy * 0.15, chaseSpeed, dt);
      return 0;
    }
    if (!weHaveIt && ball.owner !== null) {
      const chaser = nearestOf(p.team);
      if (chaser === p && p !== state.controlled) {
        moveToward(p, ball.owner.x, ball.owner.y, chaseSpeed, dt);
        return 0;
      }
    }
    let tx = p.hx + shiftX;
    let ty = p.hy + shiftY;
    if (weHaveIt && p.role !== 'DF') tx += p.team === TEAM.MAR ? 130 : -130;
    moveToward(p, clamp(tx, PITCH.left + 18, PITCH.right - 18),
      clamp(ty, PITCH.top + 18, PITCH.bottom - 18), SPEED.ai, dt);
    return 0;
  }

  function spawnConfetti(x, y) {
    // Cup-final paper in both kits' colours, plus gold for the trophy.
    const colours = ['#ffd94d', '#ff8a5c', '#57d9a3', '#6cb8ff', '#f4f8ff', '#ffb3d9'];
    for (let i = 0; i < 138; i += 1) {
      state.confetti.push({
        x: x + (random() - 0.5) * 180, y: y - random() * 70,
        vx: (random() - 0.5) * 280, vy: -60 - random() * 210,
        rot: random() * Math.PI * 2, vr: (random() - 0.5) * 9,
        life: 1.8 + random() * 1.3, colour: colours[i % colours.length],
      });
    }
  }

  function updateConfetti(dt) {
    for (let i = state.confetti.length - 1; i >= 0; i -= 1) {
      const c = state.confetti[i];
      c.life -= dt;
      if (c.life <= 0) { state.confetti.splice(i, 1); continue; }
      c.vy += 300 * dt;
      c.vx *= 1 - 0.7 * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.rot += c.vr * dt;
    }
  }

  /** Little rings bloom wherever quick feet break the surface water. */
  function updateSplashes(dt) {
    for (let i = state.splashes.length - 1; i >= 0; i -= 1) {
      const s = state.splashes[i];
      s.life -= dt;
      s.r += 46 * dt;
      if (s.life <= 0) state.splashes.splice(i, 1);
    }
    if (state.phase === 'play' && random() < 0.55) {
      const p = players[(random() * players.length) | 0];
      if (len(p.vx, p.vy) > 84) {
        state.splashes.push({ x: p.x, y: p.y + 10, r: 3, life: 0.35 });
      }
    }
  }

  function onGoal(scorer) {
    state.score[scorer] += 1;
    state.lastScorer = scorer;
    const scorerPlayer = ball.owner && ball.owner.team === scorer
      ? ball.owner
      : players.filter((q) => q.team === scorer && q.role !== 'GK')
        .sort((a, b) => dist(a, ball) - dist(b, ball))[0];
    state.scorerName = scorerPlayer ? scorerPlayer.name : TEAM.names[scorer];
    state.phase = 'goal';
    state.phaseTimer = 2.7;
    say(`${state.scorerName} buries it — the soaked crowd goes wild!`);
    ball.vx *= 0.12;
    ball.vy *= 0.12;
    ball.owner = null;
    ball.passTarget = null;
    for (const p of players) p.celebrate = p.team === scorer;
    spawnConfetti(scorer === TEAM.MAR ? PITCH.right - 60 : PITCH.left + 60, PITCH.cy);
    spawnConfetti(PITCH.cx, PITCH.cy - 60);
    return EVENT_GOAL;
  }

  function onOut(side) {
    const defender = side === 0 ? TEAM.MAR : TEAM.PEN;
    const attacker = 1 - defender;
    placeFormation();
    state.charge = 0;
    if (ball.lastTouch === attacker) {
      const gk = keeperOf(defender);
      gk.x = defendX(defender) + (defender === TEAM.MAR ? 60 : -60);
      gk.y = PITCH.cy;
      gk.holdTimer = 1.1;
      setBall(gk.x, gk.y, gk);
    } else {
      const cornerY = ball.y < PITCH.cy ? PITCH.top + 16 : PITCH.bottom - 16;
      const cornerX = side === 0 ? PITCH.left + 16 : PITCH.right - 16;
      const taker = playerOf(attacker, 3);
      taker.x = cornerX + (side === 0 ? 22 : -22);
      taker.y = cornerY + (cornerY < PITCH.cy ? 22 : -22);
      setBall(cornerX, cornerY, taker);
      if (attacker === TEAM.MAR) state.controlled = taker;
    }
    state.phase = 'kickoff';
    state.phaseTimer = 0.9;
  }

  function stepBall(dt) {
    let events = 0;
    if (ball.owner !== null) {
      const o = ball.owner;
      const reach = PLAYER_R + BALL_R - 3;
      ball.x = o.x + Math.cos(o.face) * reach;
      ball.y = o.y + Math.sin(o.face) * reach;
      ball.vx = o.vx;
      ball.vy = o.vy;
      ball.spin += len(o.vx, o.vy) * dt * 0.06;
      if (o.role === 'GK') {
        o.holdTimer -= dt;
        if (o.holdTimer <= 0) {
          o.holdTimer = 0.9;
          events |= doPass(o, null) ? EVENT_KICK : 0;
          if (ball.owner === null) state.kickPower = 0.55;
        }
      }
      return events;
    }
    // Rain-slick grass steals less pace, so loose balls travel further.
    const speed = len(ball.vx, ball.vy);
    if (speed > 0) {
      const slowed = Math.max(0, speed - KICK.frictionWet * dt);
      ball.vx *= slowed / speed;
      ball.vy *= slowed / speed;
      ball.spin += slowed * dt * 0.05;
    }
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    if (ball.y < PITCH.top + BALL_R) { ball.y = PITCH.top + BALL_R; ball.vy = Math.abs(ball.vy) * KICK.bounceWet; }
    if (ball.y > PITCH.bottom - BALL_R) { ball.y = PITCH.bottom - BALL_R; ball.vy = -Math.abs(ball.vy) * KICK.bounceWet; }
    for (const post of POSTS) {
      const d = dist(ball, post);
      if (d < BALL_R + GOAL.post && d > 0.01) {
        const nx = (ball.x - post.x) / d;
        const ny = (ball.y - post.y) / d;
        ball.x = post.x + nx * (BALL_R + GOAL.post);
        ball.y = post.y + ny * (BALL_R + GOAL.post);
        const dot = ball.vx * nx + ball.vy * ny;
        ball.vx = (ball.vx - 2 * dot * nx) * KICK.bounce;
        ball.vy = (ball.vy - 2 * dot * ny) * KICK.bounce;
        events |= EVENT_POST;
      }
    }
    const inMouth = ball.y > MOUTH_TOP + 2 && ball.y < MOUTH_BOT - 2;
    if (ball.x < PITCH.left - BALL_R * 0.4) {
      if (inMouth) return events | onGoal(TEAM.PEN);
      onOut(0);
      return events;
    }
    if (ball.x > PITCH.right + BALL_R * 0.4) {
      if (inMouth) return events | onGoal(TEAM.MAR);
      onOut(1);
      return events;
    }
    events |= tryPickup(dt);
    return events;
  }

  function tryPickup(dt) {
    const speed = len(ball.vx, ball.vy);
    let nearest = null;
    let nearestD = Infinity;
    for (const p of players) {
      const d = dist(p, ball);
      if (d < nearestD) { nearestD = d; nearest = p; }
    }
    if (nearest === null) return 0;
    const locked = state.pickupLock === nearest && state.pickupLockTimer > 0;
    if (nearest.role === 'GK') {
      const headingIn = nearest.team === TEAM.MAR ? ball.vx < -80 : ball.vx > 80;
      if (nearestD < 36 && headingIn && speed >= 460) {
        const away = nearest.team === TEAM.MAR ? 1 : -1;
        ball.vx = away * (240 + random() * 160);
        ball.vy = (ball.y < PITCH.cy ? -1 : 1) * (140 + random() * 160);
        ball.passTarget = null;
        ball.lastTouch = nearest.team;
        return EVENT_SAVE;
      }
      if (nearestD < 34 && speed < 560 && !locked) {
        ball.owner = nearest;
        ball.passTarget = null;
        ball.lastTouch = nearest.team;
        nearest.holdTimer = 0.9;
        return EVENT_SAVE;
      }
      return 0;
    }
    if (nearestD < PLAYER_R + BALL_R + 7 && speed < 470 && !locked) {
      ball.owner = nearest;
      ball.passTarget = null;
      ball.lastTouch = nearest.team;
      nearest.decideTimer = 0.5 + random() * 0.5;
      if (nearest.team === TEAM.MAR) state.controlled = nearest;
      return 0;
    }
    return 0;
  }

  // Shoulder-to-shoulder pressure builds for a beat, then one lunge
  // decides it. A sprinting chaser lunges sooner and wins more often.
  function stepTackle(dt) {
    const carrier = ball.owner;
    if (carrier === null || carrier.role === 'GK') {
      state.tackleTimer = 0;
      return 0;
    }
    const reach = PLAYER_R * 2 + 4;
    const presser = players.find((p) => p.team !== carrier.team
      && p.role !== 'GK' && p.tackleCd <= 0 && dist(p, carrier) < reach) || null;
    if (presser === null) {
      state.tackleTimer = 0;
      return 0;
    }
    state.tackleTimer += dt;
    const lunging = presser === state.controlled && state.sprintHeld;
    const windUp = lunging ? 0.18 : 0.3;
    if (state.tackleTimer < windUp) return 0;
    state.tackleTimer = 0;
    presser.tackleCd = 0.7;
    const won = random() < (lunging ? 0.62 : 0.45);
    if (!won) return 0;
    ball.owner = presser;
    ball.passTarget = null;
    ball.lastTouch = presser.team;
    // The beaten carrier needs a heartbeat before snatching it back.
    state.pickupLock = carrier;
    state.pickupLockTimer = 0.45;
    state.charge = 0;
    if (presser.team === TEAM.MAR) state.controlled = presser;
    return EVENT_TACKLE;
  }

  function pickControlled(input) {
    if (ball.owner !== null && ball.owner.team === TEAM.MAR && ball.owner.role !== 'GK') {
      state.controlled = ball.owner;
      return;
    }
    state.switchTimer -= 1;
    const nearest = nearestOf(TEAM.MAR);
    if (input.switchPlayer) {
      const sorted = players
        .filter((p) => p.team === TEAM.MAR && p.role !== 'GK')
        .sort((a, b) => dist(a, ball) - dist(b, ball));
      const at = sorted.indexOf(state.controlled);
      state.controlled = sorted[(at + 1) % sorted.length];
      state.switchTimer = 18;
      return;
    }
    if (state.switchTimer <= 0 && nearest !== null && nearest !== state.controlled) {
      if (dist(nearest, ball) < dist(state.controlled, ball) - 14) state.controlled = nearest;
      state.switchTimer = 9;
    }
  }

  function stepControlled(input, dt) {
    const p = state.controlled;
    let events = 0;
    state.sprintHeld = input.sprint;
    if (input.sprint && state.stamina > 0.02) {
      state.stamina = Math.max(0, state.stamina - STAMINA.drain * dt);
    } else {
      state.stamina = Math.min(STAMINA.max, state.stamina + STAMINA.regen * dt);
    }
    const sprinting = input.sprint && state.stamina > 0.02;
    let speed = sprinting ? SPEED.sprint : SPEED.run;
    if (ball.owner === p) speed *= SPEED.dribble;
    const wantX = input.dx * speed;
    const wantY = input.dy * speed;
    const blend = clamp(dt * 12, 0, 1);
    p.vx += (wantX - p.vx) * blend;
    p.vy += (wantY - p.vy) * blend;
    if (len(p.vx, p.vy) > 24) p.face = Math.atan2(p.vy, p.vx);
    else if (input.mouseActive) p.face = Math.atan2(input.mouseY - p.y, input.mouseX - p.x);
    if (ball.owner === p) {
      if (input.shootHeld) state.charge = clamp(state.charge + dt / KICK.chargeSeconds, 0, 1);
      if (input.shootReleased && state.charge > 0.04) {
        events |= doShoot(p, state.charge, input);
        state.charge = 0;
      } else if (input.through) {
        events |= doThrough(p, input);
        state.charge = 0;
      } else if (input.pass || input.clickPass) {
        events |= doPass(p, input);
        state.charge = 0;
      }
    } else {
      state.charge = 0;
    }
    return events;
  }

  // Advance every body one tick, keep everyone inside the white
  // lines, then nudge overlapping shoulders apart so the pack reads
  // as ten animals rather than one blob. The ball keeps a short
  // ribbon of recent spots for its motion smear.
  function integrate(dt) {
    for (const p of players) {
      p.x = clamp(p.x + p.vx * dt, PITCH.left - 6, PITCH.right + 6);
      p.y = clamp(p.y + p.vy * dt, PITCH.top + 8, PITCH.bottom - 8);
      if (p.tackleCd > 0) p.tackleCd = Math.max(0, p.tackleCd - dt);
    }
    const shoulderRoom = PLAYER_R * 2 - 5;
    for (let i = 0; i < players.length; i += 1) {
      for (let j = i + 1; j < players.length; j += 1) {
        const first = players[i];
        const second = players[j];
        const apartX = second.x - first.x;
        const apartY = second.y - first.y;
        const apart = Math.hypot(apartX, apartY);
        if (apart <= 0.01 || apart >= shoulderRoom) continue;
        const share = ((shoulderRoom - apart) / apart) * 0.5;
        first.x -= apartX * share;
        first.y -= apartY * share;
        second.x += apartX * share;
        second.y += apartY * share;
      }
    }
    ball.trail.push({ x: ball.x, y: ball.y });
    while (ball.trail.length > 14) ball.trail.shift();
  }

  /** Level at the whistle: five kicks each decide who lifts the cup. */
  function startShootout() {
    state.phase = 'shootout';
    state.shootout = {
      kicks: [[], []],
      turn: TEAM.MAR,
      round: 0,
      aim: 0,
      aimDir: 1,
      stage: 'aim',
      stageTimer: 0,
      lastResult: '',
      winner: -1,
      takerName: '',
    };
    placeShootout();
    return EVENT_SHOOTOUT | EVENT_WHISTLE;
  }

  function placeShootout() {
    const so = state.shootout;
    const taker = playerOf(so.turn, 4 - (so.round % 4));
    const keeper = keeperOf(1 - so.turn);
    so.takerName = taker.name;
    for (const p of players) {
      p.vx = 0; p.vy = 0; p.celebrate = false; p.dive = 0;
      if (p === taker) {
        p.x = PITCH.right - 190; p.y = PITCH.cy + 34; p.face = 0;
      } else if (p === keeper) {
        p.x = PITCH.right - 14; p.y = PITCH.cy; p.face = Math.PI;
      } else if (p.team === so.turn) {
        p.x = PITCH.cx - 60 + p.slot * 28; p.y = PITCH.cy - 120 + p.slot * 16; p.face = 0;
      } else {
        p.x = PITCH.cx - 60 + p.slot * 28; p.y = PITCH.cy + 96 + p.slot * 16; p.face = 0;
      }
    }
    setBall(PITCH.right - 104, PITCH.cy, null);
    ball.lastTouch = so.turn;
    so.stage = 'aim';
    so.stageTimer = 0;
  }

  function shootoutDecided() {
    const so = state.shootout;
    const a = so.kicks[0].filter(Boolean).length;
    const b = so.kicks[1].filter(Boolean).length;
    const takenA = so.kicks[0].length;
    const takenB = so.kicks[1].length;
    if (takenA >= SHOOTOUT.rounds && takenB >= SHOOTOUT.rounds) {
      if (a !== b) return a > b ? TEAM.MAR : TEAM.PEN;
      return -1;
    }
    const leftA = SHOOTOUT.rounds - takenA;
    const leftB = SHOOTOUT.rounds - takenB;
    if (a > b + leftB) return TEAM.MAR;
    if (b > a + leftA) return TEAM.PEN;
    return -1;
  }

  function takeShootoutKick(aimNorm) {
    const so = state.shootout;
    const keeper = keeperOf(1 - so.turn);
    const guess = random() < SHOOTOUT.keeperGuess
      ? clamp(aimNorm + (random() - 0.5) * 0.5, -1, 1)
      : (random() * 2 - 1);
    // Placed corners beat a correct guess more often than central kicks.
    const corner = Math.abs(aimNorm) > 0.8;
    const saved = Math.abs(guess - aimNorm) < (corner ? 0.21 : 0.33);
    const scored = !saved && Math.abs(aimNorm) <= 1.04;
    so.kicks[so.turn].push(scored);
    so.lastResult = scored ? 'GOAL!' : saved ? 'SAVED!' : 'WIDE!';
    say(scored ? `${so.takerName} sends the keeper the wrong way!` : `${so.takerName} cannot beat the dive!`);
    keeper.dive = 1;
    keeper.y = clamp(PITCH.cy + guess * (GOAL.mouth / 2), MOUTH_TOP + 8, MOUTH_BOT - 8);
    ball.x = PITCH.right - 20;
    ball.y = clamp(PITCH.cy + aimNorm * (GOAL.mouth / 2), MOUTH_TOP - 8, MOUTH_BOT + 8);
    ball.vx = 0; ball.vy = 0;
    if (scored) spawnConfetti(PITCH.right - 60, PITCH.cy);
    so.stage = 'result';
    so.stageTimer = 1.5;
    return scored ? EVENT_GOAL : EVENT_SAVE;
  }

  function stepShootout(dt, inp) {
    const so = state.shootout;
    if (so.stage === 'aim') {
      so.aim += so.aimDir * dt / (SHOOTOUT.aimPeriod / 2);
      if (so.aim > 1) { so.aim = 1; so.aimDir = -1; }
      if (so.aim < -1) { so.aim = -1; so.aimDir = 1; }
      const playerKick = so.turn === TEAM.MAR;
      so.stageTimer += dt;
      if (playerKick && (inp.shootReleased || inp.pass || inp.clickPass)) {
        return takeShootoutKick(clamp(so.aim + inp.dx * 0.15, -1.1, 1.1));
      }
      if (!playerKick && so.stageTimer > 1.1) {
        return takeShootoutKick((random() * 2 - 1) * 0.92);
      }
      if (playerKick && so.stageTimer > 6) return takeShootoutKick(so.aim);
      return 0;
    }
    so.stageTimer -= dt;
    if (so.stageTimer > 0) return 0;
    const winner = shootoutDecided();
    if (winner !== -1) {
      so.winner = winner;
      state.phase = 'over';
      for (const p of players) p.celebrate = p.team === winner;
      spawnConfetti(PITCH.cx, PITCH.cy - 80);
      return EVENT_OVER | EVENT_WHISTLE;
    }
    so.turn = 1 - so.turn;
    if (so.turn === TEAM.MAR) so.round += 1;
    placeShootout();
    return EVENT_WHISTLE;
  }

  function updateStats(dt) {
    // Possession accrues to whoever holds the ball; momentum leans with it.
    if (ball.owner) state.stats.poss[ball.owner.team] += dt;
    const drift = ball.owner ? (ball.owner.team === TEAM.MAR ? 0.13 : -0.13) : 0;
    state.stats.momentum = clamp(state.stats.momentum * (1 - 0.24 * dt) + drift * dt, -1, 1);
    if (state.commentaryTimer > 0) state.commentaryTimer -= dt;
  }

  /** Share of the ball as whole percents, ready for the scoreboard strip. */
  function possessionPct() {
    const a = state.stats.poss[0];
    const b = state.stats.poss[1];
    const sum = Math.max(0.001, a + b);
    return [Math.round((a / sum) * 100), Math.round((b / sum) * 100)];
  }

  const IDLE = {
    dx: 0, dy: 0, sprint: false, pass: false, clickPass: false, through: false,
    shootHeld: false, shootReleased: false, switchPlayer: false,
    mouseX: 0, mouseY: 0, mouseActive: false,
  };

  function step(dt, input) {
    const inp = input || IDLE;
    let events = 0;
    state.time += dt;
    updateConfetti(dt);
    updateSplashes(dt);
    if (state.pickupLockTimer > 0) state.pickupLockTimer -= dt;
    if (state.phase === 'title' || state.phase === 'over') {
      for (const p of players) { p.vx *= 0.8; p.vy *= 0.8; }
      integrate(dt);
      return events;
    }
    if (state.phase === 'shootout') {
      events |= stepShootout(dt, inp);
      integrate(dt);
      return events;
    }
    if (state.phase === 'goal') {
      state.phaseTimer -= dt;
      const scorer = players.find((q) => q.team === state.lastScorer && q.name === state.scorerName);
      for (const p of players) {
        if (p.celebrate && scorer) {
          moveToward(p, scorer.x + (p.slot - 2) * 30, scorer.y + (p.slot % 2 ? 26 : -26), 150, dt);
        } else if (p.celebrate) {
          moveToward(p, PITCH.cx, PITCH.cy + (p.slot - 2) * 34, 130, dt);
        } else moveToward(p, p.hx, p.hy, 90, dt);
      }
      integrate(dt);
      if (state.phaseTimer <= 0) kickoff(1 - state.lastScorer);
      return events;
    }
    state.clock += dt;
    updateStats(dt);
    if (state.clock >= MATCH_SECONDS) {
      state.clock = MATCH_SECONDS;
      if (state.score[0] === state.score[1]) return startShootout();
      state.phase = 'over';
      for (const p of players) p.celebrate = state.score[TEAM.MAR] > state.score[TEAM.PEN] && p.team === TEAM.MAR;
      spawnConfetti(PITCH.cx, PITCH.cy - 80);
      return EVENT_OVER | EVENT_WHISTLE;
    }
    if (state.phase === 'kickoff') {
      state.phaseTimer -= dt;
      for (const p of players) {
        if (p !== ball.owner) moveToward(p, p.hx, p.hy, 160, dt);
        else { p.vx *= 0.8; p.vy *= 0.8; }
      }
      integrate(dt);
      events |= stepBall(dt);
      if (state.phaseTimer <= 0) state.phase = 'play';
      return events;
    }
    pickControlled(inp);
    events |= stepControlled(inp, dt);
    for (const p of players) {
      if (p === state.controlled) continue;
      events |= aiMove(p, dt);
    }
    integrate(dt);
    events |= stepBall(dt);
    if (state.phase === 'play') events |= stepTackle(dt);
    return events;
  }

  toTitle();
  return { state, reset, toTitle, kickoff, step, spawnConfetti, playerOf, possessionPct, startShootout };
}
