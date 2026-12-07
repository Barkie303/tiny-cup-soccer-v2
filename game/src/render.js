// Painter for the final: match state plus screen name go in, a framed
// 1280x720 night scene comes out, letterboxed onto whatever window it
// finds. Pure canvas work throughout — striped wet grass, a bouncing
// crowd, numbered marmots and penguins, a pentagon-marked ball, and a
// scoreboard carrying possession, attempts, momentum, weather and the
// live ticker. Titles show the road to the final; level scores swap
// the trophy panel for the shootout card until somebody blinks.
import { BALL_R, BRACKET, CROWD_COLOURS, FIELD, FONT, GOAL, PALETTE, PITCH, PLAYER_R, TEAM, WEATHER } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const MOUTH_TOP = PITCH.cy - GOAL.mouth / 2;
const MOUTH_BOT = PITCH.cy + GOAL.mouth / 2;

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  const crowd = [];
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  function crowdBand(x0, y0, x1, y1) {
    for (let y = y0; y < y1; y += 15) {
      for (let x = x0; x < x1; x += 15) {
        crowd.push({ x: x + rnd() * 5, y: y + rnd() * 4, c: CROWD_COLOURS[(rnd() * CROWD_COLOURS.length) | 0], ph: rnd() * 6.28 });
      }
    }
  }
  crowdBand(14, 34, FIELD.width - 14, 104);
  crowdBand(14, 632, FIELD.width - 14, 706);
  crowdBand(14, 118, 96, 618);
  crowdBand(FIELD.width - 96, 118, FIELD.width - 14, 618);

  // Rain is a fixed cast of streaks recycled by the clock, never reallocated.
  const drops = [];
  for (let i = 0; i < WEATHER.drops; i += 1) {
    drops.push({ x: rnd() * FIELD.width, y: rnd() * FIELD.height, v: 520 + rnd() * 380, l: 10 + rnd() * 14 });
  }

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(window.innerWidth * ratio);
    canvas.height = Math.round(window.innerHeight * ratio);
    view.scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    view.x = (canvas.width - FIELD.width * view.scale) / 2;
    view.y = (canvas.height - FIELD.height * view.scale) / 2;
  }

  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const ratio = window.devicePixelRatio || 1;
    return {
      x: ((clientX - rect.left) * ratio - view.x) / view.scale,
      y: ((clientY - rect.top) * ratio - view.y) / view.scale,
    };
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight) {
    const key = `${weight || 400} ${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight || 400} ${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align || 'center';
    context.fillText(value, x, y);
  }

  function drawStands(time, excited) {
    context.fillStyle = PALETTE.stand;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.standDark;
    context.fillRect(0, 108, FIELD.width, 10);
    context.fillRect(0, 622, FIELD.width, 10);
    const amp = excited ? 5.5 : 2;
    const speed = excited ? 9.5 : 4;
    for (const dot of crowd) {
      context.fillStyle = dot.c;
      // A slow wave rolls along the stands on top of each fan's own bounce.
      const wave = Math.sin(dot.x * 0.012 - time * (excited ? 3.2 : 1.1)) * (excited ? 3.4 : 1.2);
      context.beginPath();
      context.arc(dot.x, dot.y + Math.sin(time * speed + dot.ph) * amp + wave, 4.4, 0, Math.PI * 2);
      context.fill();
    }
    context.fillStyle = '#1d2f55';
    context.fillRect(PITCH.cx - 262, 2, 524, 30);
    text('★ TINY CUP FINAL · PENALTY KINGS ★', PITCH.cx, 25, 23, PALETTE.banner, 'center', 800);
    for (let i = 0; i < 8; i += 1) {
      const x = 150 + i * 140;
      context.fillStyle = i % 2 === 0 ? PALETTE.mar : '#6cb8ff';
      context.beginPath();
      context.moveTo(x, 700);
      context.lineTo(x + 34, 706 + Math.sin(time * 3 + i) * 2);
      context.lineTo(x, 712);
      context.closePath();
      context.fill();
    }
  }

  function line(x1, y1, x2, y2) {
    context.beginPath();
    context.moveTo(x1, y1);
    context.lineTo(x2, y2);
    context.stroke();
  }

  function drawPitch(state) {
    // Fourteen mowing bands catch the floodlights a touch more crisply.
    const stripes = 14;
    const w = PITCH.width / stripes;
    for (let i = 0; i < stripes; i += 1) {
      context.fillStyle = i % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
      context.fillRect(PITCH.left + i * w, PITCH.top, w + 1, PITCH.height);
    }
    context.fillStyle = PALETTE.wetSheen;
    context.fillRect(PITCH.left, PITCH.top, PITCH.width, PITCH.height);
    for (const puddle of state.puddles) {
      context.fillStyle = PALETTE.puddle;
      context.beginPath();
      context.ellipse(puddle.x, puddle.y, puddle.rx, puddle.ry, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = 'rgba(255,255,255,0.18)';
      context.beginPath();
      context.ellipse(puddle.x - puddle.rx * 0.25, puddle.y - 2, puddle.rx * 0.4, puddle.ry * 0.45, 0, 0, Math.PI * 2);
      context.fill();
    }
    context.strokeStyle = PALETTE.line;
    context.lineWidth = 3;
    context.strokeRect(PITCH.left, PITCH.top, PITCH.width, PITCH.height);
    line(PITCH.cx, PITCH.top, PITCH.cx, PITCH.bottom);
    context.beginPath();
    context.arc(PITCH.cx, PITCH.cy, 72, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = PALETTE.line;
    context.beginPath();
    context.arc(PITCH.cx, PITCH.cy, 4, 0, Math.PI * 2);
    context.fill();
    drawBox(true);
    drawBox(false);
    for (const [cx, cy, a0] of [
      [PITCH.left, PITCH.top, 0], [PITCH.right, PITCH.top, Math.PI / 2],
      [PITCH.right, PITCH.bottom, Math.PI], [PITCH.left, PITCH.bottom, -Math.PI / 2],
    ]) {
      context.beginPath();
      context.arc(cx, cy, 15, a0, a0 + Math.PI / 2);
      context.stroke();
    }
  }

  // Penalty-area furniture, mirrored by side: the big box, the
  // six-yard box, the spot, and the arc that keeps everyone honest.
  function drawBox(leftSide) {
    const inward = leftSide ? 1 : -1;
    const goalLineX = leftSide ? PITCH.left : PITCH.right;
    const bigLeft = Math.min(goalLineX, goalLineX + inward * 152);
    const smallLeft = Math.min(goalLineX, goalLineX + inward * 62);
    context.strokeRect(bigLeft, PITCH.cy - 152, 152, 304);
    context.strokeRect(smallLeft, PITCH.cy - 84, 62, 168);
    const spotX = goalLineX + inward * 104;
    context.fillStyle = PALETTE.line;
    context.beginPath();
    context.arc(spotX, PITCH.cy, 4, 0, Math.PI * 2);
    context.fill();
    const arcStart = leftSide ? -0.93 : Math.PI - 0.93;
    context.beginPath();
    context.arc(spotX, PITCH.cy, 66, arcStart, arcStart + 1.86);
    context.stroke();
  }

  // A netted pocket behind each goal line: pale mesh, bright frame,
  // and round posts sitting exactly on the line itself.
  function drawGoal(leftSide) {
    const backX = leftSide ? PITCH.left - GOAL.depth : PITCH.right;
    const frontX = backX + GOAL.depth;
    context.fillStyle = 'rgba(244,248,255,0.10)';
    context.fillRect(backX, MOUTH_TOP, GOAL.depth, GOAL.mouth);
    context.strokeStyle = 'rgba(244,248,255,0.45)';
    context.lineWidth = 1;
    for (let meshX = backX + 7; meshX < frontX; meshX += 7) {
      line(meshX, MOUTH_TOP, meshX, MOUTH_BOT);
    }
    for (let meshY = MOUTH_TOP + 7; meshY < MOUTH_BOT; meshY += 7) {
      line(backX, meshY, frontX, meshY);
    }
    context.strokeStyle = '#ffffff';
    context.lineWidth = 4;
    line(backX, MOUTH_TOP, frontX, MOUTH_TOP);
    line(backX, MOUTH_BOT, frontX, MOUTH_BOT);
    const rearX = leftSide ? backX : frontX;
    line(rearX, MOUTH_TOP, rearX, MOUTH_BOT);
    const postX = leftSide ? PITCH.left : PITCH.right;
    for (const postY of [MOUTH_TOP, MOUTH_BOT]) {
      context.fillStyle = '#ffffff';
      context.beginPath();
      context.arc(postX, postY, GOAL.post, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#26324a';
      context.lineWidth = 1.5;
      context.stroke();
    }
  }

  // Weather on the lens: every streak falls at its own pace,
  // leaning with the wind, and wraps from the bottom back to the
  // top so the downpour never thins out.
  function drawRain(time) {
    context.strokeStyle = PALETTE.rain;
    context.lineWidth = 1.6;
    context.beginPath();
    for (const drop of drops) {
      const fallen = ((drop.y + time * drop.v) % FIELD.height + FIELD.height) % FIELD.height;
      const driftX = drop.x + fallen * 0.08;
      context.moveTo(driftX, fallen);
      context.lineTo(driftX - 3, fallen + drop.l);
    }
    context.stroke();
  }

  // Boot-splash rings: wide, flat ellipses that fade as they grow,
  // drawn at each ring's own remaining strength.
  function drawSplashes(state) {
    context.strokeStyle = 'rgba(190,220,255,0.6)';
    context.lineWidth = 1.4;
    for (const ring of state.splashes) {
      context.globalAlpha = Math.max(0, ring.life / 0.35) * 0.7;
      context.beginPath();
      context.ellipse(ring.x, ring.y, ring.r, ring.r * 0.35, 0, 0, Math.PI * 2);
      context.stroke();
    }
    context.globalAlpha = 1;
  }

  // The ball: a fading ribbon of where it has been, a soft shadow
  // on the wet grass, then the white sphere with its spinning
  // five-point patch so pace reads at a glance.
  function drawBall(state) {
    const ball = state.ball;
    const ribbon = ball.trail;
    for (let i = 0; i < ribbon.length; i += 1) {
      const ghost = ribbon[i];
      const fade = ribbon.length > 0 ? (i / ribbon.length) * 0.16 : 0;
      context.fillStyle = `rgba(255,255,255,${fade})`;
      context.beginPath();
      context.arc(ghost.x, ghost.y, BALL_R * 0.7, 0, Math.PI * 2);
      context.fill();
    }
    context.fillStyle = 'rgba(0,0,0,0.25)';
    context.beginPath();
    context.ellipse(ball.x, ball.y + BALL_R * 0.75, BALL_R * 0.9, BALL_R * 0.38, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.ball;
    context.beginPath();
    context.arc(ball.x, ball.y, BALL_R, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = PALETTE.ballMark;
    context.lineWidth = 1.4;
    context.stroke();
    context.fillStyle = PALETTE.ballMark;
    context.beginPath();
    for (let corner = 0; corner < 5; corner += 1) {
      const angle = ball.spin + (corner / 5) * Math.PI * 2;
      const patchX = ball.x + Math.cos(angle) * BALL_R * 0.42;
      const patchY = ball.y + Math.sin(angle) * BALL_R * 0.42;
      if (corner === 0) context.moveTo(patchX, patchY);
      else context.lineTo(patchX, patchY);
    }
    context.closePath();
    context.fill();
  }

  function drawAnimal(x, y, face, team, num, scale, lift) {
    const r = PLAYER_R * (scale || 1);
    context.fillStyle = 'rgba(0,0,0,0.28)';
    context.beginPath();
    context.ellipse(x, y + r * 0.8, r * (lift ? 0.7 : 0.95), r * 0.4, 0, 0, Math.PI * 2);
    context.fill();
    const yy = y - (lift || 0);
    const fx = Math.cos(face);
    const fy = Math.sin(face);
    const px = -fy;
    const py = fx;
    if (team === TEAM.MAR) {
      context.fillStyle = PALETTE.marDark;
      for (const s of [-1, 1]) {
        context.beginPath();
        context.arc(x - fx * r * 0.55 + px * s * r * 0.62, yy - fy * r * 0.55 + py * s * r * 0.62, r * 0.34, 0, Math.PI * 2);
        context.fill();
      }
      context.beginPath();
      context.ellipse(x - fx * r * 1.05, yy - fy * r * 1.05, r * 0.42, r * 0.26, face, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.mar;
      context.beginPath();
      context.arc(x, yy, r, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.marBelly;
      context.beginPath();
      context.arc(x + fx * r * 0.3, yy + fy * r * 0.3, r * 0.58, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#5b3413';
      context.beginPath();
      context.arc(x + fx * r * 0.92, yy + fy * r * 0.92, r * 0.16, 0, Math.PI * 2);
      context.fill();
    } else {
      context.fillStyle = PALETTE.pen;
      for (const s of [-1, 1]) {
        context.beginPath();
        context.ellipse(x + px * s * r * 0.95, yy + py * s * r * 0.95, r * 0.5, r * 0.24, face + s * 0.5, 0, Math.PI * 2);
        context.fill();
      }
      context.beginPath();
      context.arc(x, yy, r, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.penBelly;
      context.beginPath();
      context.arc(x + fx * r * 0.32, yy + fy * r * 0.32, r * 0.6, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.penBeak;
      context.beginPath();
      context.moveTo(x + fx * r * 1.12, yy + fy * r * 1.12);
      context.lineTo(x + fx * r * 0.7 + px * r * 0.24, yy + fy * r * 0.7 + py * r * 0.24);
      context.lineTo(x + fx * r * 0.7 - px * r * 0.24, yy + fy * r * 0.7 - py * r * 0.24);
      context.closePath();
      context.fill();
    }
    if (num !== null && num !== undefined) {
      context.textBaseline = 'middle';
      text(String(num), x + fx * r * 0.18, yy + fy * r * 0.18, r * 0.85, team === TEAM.MAR ? '#7a3c0d' : '#22304d', 'center', 800);
      context.textBaseline = 'alphabetic';
    }
  }

  function drawPlayers(state, time) {
    const sorted = [...state.players].sort((a, b) => a.y - b.y);
    for (const p of sorted) {
      const lift = p.celebrate ? Math.abs(Math.sin(time * 7 + p.slot * 1.3)) * 10 : 0;
      if (p === state.controlled && state.phase === 'play') {
        context.strokeStyle = PALETTE.gold;
        context.lineWidth = 3;
        context.beginPath();
        context.arc(p.x, p.y, PLAYER_R + 6 + Math.sin(time * 5) * 1.5, 0, Math.PI * 2);
        context.stroke();
        context.fillStyle = PALETTE.gold;
        context.beginPath();
        context.moveTo(p.x, p.y - PLAYER_R - 16);
        context.lineTo(p.x - 6, p.y - PLAYER_R - 25);
        context.lineTo(p.x + 6, p.y - PLAYER_R - 25);
        context.closePath();
        context.fill();
      }
      if (p.dive > 0.05) {
        context.save();
        context.translate(p.x, p.y);
        context.rotate(p.vy >= 0 ? Math.PI / 2 : -Math.PI / 2);
        context.scale(1 + p.dive * 0.45, 1 - p.dive * 0.18);
        context.translate(-p.x, -p.y);
        drawAnimal(p.x, p.y, p.face, p.team, p.num, 1, lift);
        context.restore();
      } else {
        drawAnimal(p.x, p.y, p.face, p.team, p.num, 1, lift);
      }
    }
    if (state.charge > 0.02 && state.ball.owner === state.controlled) {
      const p = state.controlled;
      const w = 44;
      context.fillStyle = 'rgba(13,21,38,0.75)';
      context.fillRect(p.x - w / 2 - 2, p.y - PLAYER_R - 34, w + 4, 9);
      context.fillStyle = state.charge > 0.8 ? '#ff5a4d' : state.charge > 0.45 ? PALETTE.gold : PALETTE.accent;
      context.fillRect(p.x - w / 2, p.y - PLAYER_R - 32, w * state.charge, 5);
    }
  }

  function roundRect(x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }

  function possessionOf(state) {
    const a = state.stats.poss[0];
    const b = state.stats.poss[1];
    const sum = Math.max(0.001, a + b);
    return [Math.round((a / sum) * 100), Math.round((b / sum) * 100)];
  }

  function drawHud(state, screen) {
    const minute = Math.min(90, Math.floor(state.clock));
    context.fillStyle = PALETTE.panel;
    roundRect(PITCH.cx - 210, 44, 420, 56, 12);
    context.fill();
    context.strokeStyle = 'rgba(244,248,255,0.25)';
    context.lineWidth = 1.5;
    context.stroke();
    context.fillStyle = PALETTE.mar;
    roundRect(PITCH.cx - 196, 58, 30, 28, 6);
    context.fill();
    context.fillStyle = '#6cb8ff';
    roundRect(PITCH.cx + 166, 58, 30, 28, 6);
    context.fill();
    context.textBaseline = 'middle';
    text('MAR', PITCH.cx - 118, 73, 26, PALETTE.text, 'center', 800);
    text(`${state.score[0]} — ${state.score[1]}`, PITCH.cx, 73, 34, PALETTE.text, 'center', 800);
    text('PEN', PITCH.cx + 118, 73, 26, PALETTE.text, 'center', 800);
    context.textBaseline = 'alphabetic';
    context.fillStyle = PALETTE.gold;
    roundRect(PITCH.cx - 34, 102, 68, 24, 6);
    context.fill();
    text(state.phase === 'shootout' ? 'PENS' : `${minute}'`, PITCH.cx, 120, 19, '#26324a', 'center', 800);

    // Conditions card, parked in the top-right corner of the stands.
    context.fillStyle = 'rgba(13,21,38,0.82)';
    roundRect(FIELD.width - 212, 44, 194, 56, 10);
    context.fill();
    text(`☔ ${WEATHER.label}`, FIELD.width - 115, 66, 16, PALETTE.sky, 'center', 800);
    text(WEATHER.detail, FIELD.width - 115, 86, 11, PALETTE.muted, 'center', 600);

    if (screen === SCREEN_PLAY) {
      const poss = possessionOf(state);
      // Bottom strip: who holds the ball, who shoots, who is surging.
      context.fillStyle = 'rgba(13,21,38,0.82)';
      roundRect(PITCH.cx - 250, FIELD.height - 52, 500, 38, 10);
      context.fill();
      text(`POSS ${poss[0]}%–${poss[1]}%`, PITCH.cx - 150, FIELD.height - 28, 14, PALETTE.text, 'center', 700);
      text(`SHOTS ${state.stats.shots[0]}–${state.stats.shots[1]}`, PITCH.cx + 10, FIELD.height - 28, 14, PALETTE.text, 'center', 700);
      text('MOMENTUM', PITCH.cx + 150, FIELD.height - 40, 10, PALETTE.muted, 'center', 700);
      context.fillStyle = '#2a3a5c';
      context.fillRect(PITCH.cx + 95, FIELD.height - 30, 110, 7);
      const m = state.stats.momentum;
      context.fillStyle = m >= 0 ? PALETTE.mar : PALETTE.sky;
      const mw = Math.abs(m) * 55;
      context.fillRect(m >= 0 ? PITCH.cx + 150 : PITCH.cx + 150 - mw, FIELD.height - 30, mw, 7);
      // Legs meter top left, flashing the sprint tag while Shift is held.
      context.fillStyle = 'rgba(13,21,38,0.7)';
      roundRect(18, 44, 176, 30, 8);
      context.fill();
      text('STAMINA', 30, 64, 12, PALETTE.muted, 'left', 700);
      context.fillStyle = '#2a3a5c';
      context.fillRect(92, 55, 62, 8);
      context.fillStyle = state.stamina > 0.25 ? PALETTE.accent : '#ff5a4d';
      context.fillRect(92, 55, 62 * state.stamina, 8);
      if (state.sprintHeld && state.stamina > 0.02) {
        text('SPRINT', 158, 64, 10, PALETTE.gold, 'left', 800);
      }
      context.fillStyle = 'rgba(13,21,38,0.82)';
      roundRect(PITCH.cx - 330, FIELD.height - 82, 660, 24, 8);
      context.fill();
      text('WASD move · Space pass · E through · hold X shoot · Shift sprint · Q switch · P pause', PITCH.cx, FIELD.height - 66, 14, 'rgba(242,246,255,0.92)', 'center', 600);
      // Live ticker: latest call from the world, fading as its timer runs out.
      if (state.commentary) {
        const fresh = Math.min(1, Math.max(0.35, (state.commentaryTimer || 0) / 2));
        context.fillStyle = `rgba(13,21,38,${0.55 + fresh * 0.3})`;
        roundRect(PITCH.cx - 330, FIELD.height - 112, 660, 24, 8);
        context.fill();
        text(`🎙 ${state.commentary}`, PITCH.cx, FIELD.height - 96, 14, PALETTE.gold, 'center', 700);
      }
    }
  }

  function drawConfetti(state) {
    for (const c of state.confetti) {
      context.save();
      context.translate(c.x, c.y);
      context.rotate(c.rot);
      context.globalAlpha = Math.min(1, c.life);
      context.fillStyle = c.colour;
      context.fillRect(-4, -2.5, 8, 5);
      context.restore();
    }
    context.globalAlpha = 1;
  }

  function drawGoalBanner(state) {
    if (state.phase !== 'goal') return;
    const t = 2.6 - state.phaseTimer;
    const scale = t < 0.18 ? 0.6 + (t / 0.18) * 0.5 : 1.1 - Math.min(0.1, (t - 0.18) * 0.2);
    context.save();
    context.translate(PITCH.cx, PITCH.cy - 70);
    context.scale(scale, scale);
    context.fillStyle = 'rgba(13,21,38,0.62)';
    roundRect(-300, -92, 600, 168, 18);
    context.fill();
    context.strokeStyle = 'rgba(255,217,77,0.6)';
    context.lineWidth = 2;
    context.stroke();
    text('GOAL!', 0, 2, 88, PALETTE.gold, 'center', 900);
    const minute = Math.min(90, Math.floor(state.clock));
    const who = state.lastScorer === TEAM.MAR ? 'Marmots' : 'Penguins';
    text(`${state.scorerName} finds the net for the ${who}!  ${minute}'`, 0, 40, 24, PALETTE.text, 'center', 700);
    text(`MAR ${state.score[0]} — ${state.score[1]} PEN`, 0, 66, 20, PALETTE.muted, 'center', 700);
    context.restore();
  }

  function drawShootoutCard(state, cx, cy, compact) {
    const so = state.shootout;
    if (!so) return;
    const scored = [so.kicks[0].filter(Boolean).length, so.kicks[1].filter(Boolean).length];
    const w = compact ? 460 : 520;
    const h = compact ? 118 : 132;
    context.fillStyle = 'rgba(13,21,38,0.9)';
    roundRect(cx - w / 2, cy - h / 2, w, h, 14);
    context.fill();
    context.strokeStyle = 'rgba(255,217,77,0.55)';
    context.lineWidth = 2;
    context.stroke();
    text('PENALTY SHOOTOUT', cx, cy - h / 2 + 26, 18, PALETTE.gold, 'center', 900);
    for (let team = 0; team < 2; team += 1) {
      const y = cy - 18 + team * 34;
      text(TEAM.short[team], cx - w / 2 + 44, y + 5, 16, PALETTE.text, 'center', 800);
      for (let i = 0; i < 5; i += 1) {
        const x = cx - 90 + i * 42;
        context.beginPath();
        context.arc(x, y, 13, 0, Math.PI * 2);
        const kick = so.kicks[team][i];
        if (kick === true) { context.fillStyle = PALETTE.accent; context.fill(); text('✓', x, y + 5, 15, '#0d1526', 'center', 900); }
        else if (kick === false) { context.fillStyle = '#ff5a4d'; context.fill(); text('✗', x, y + 5, 15, '#ffffff', 'center', 900); }
        else { context.strokeStyle = 'rgba(244,248,255,0.4)'; context.lineWidth = 2; context.stroke(); }
      }
      text(String(scored[team]), cx + w / 2 - 44, y + 6, 22, PALETTE.gold, 'center', 900);
    }
    if (!compact && so.stage === 'result') {
      text(so.lastResult, cx, cy + h / 2 - 10, 16, PALETTE.accent, 'center', 800);
    }
  }

  function drawShootout(state, time) {
    const so = state.shootout;
    if (!so) return;
    drawShootoutCard(state, PITCH.cx, 196, false);
    if (so.stage === 'aim') {
      const barX = PITCH.cx - 180;
      const barY = PITCH.cy + 150;
      context.fillStyle = 'rgba(13,21,38,0.85)';
      roundRect(barX - 14, barY - 34, 388, 76, 12);
      context.fill();
      text(so.turn === TEAM.MAR ? `${so.takerName} to take it — X to shoot!` : `${so.takerName} steps up…`, PITCH.cx, barY - 12, 16, PALETTE.text, 'center', 700);
      context.fillStyle = '#2a3a5c';
      context.fillRect(barX, barY, 360, 12);
      context.fillStyle = PALETTE.accent;
      context.fillRect(barX + 150, barY, 60, 12);
      const ax = barX + ((so.aim + 1) / 2) * 360;
      context.fillStyle = PALETTE.gold;
      context.beginPath();
      context.moveTo(ax, barY - 4);
      context.lineTo(ax - 8, barY - 16);
      context.lineTo(ax + 8, barY - 16);
      context.closePath();
      context.fill();
      context.fillRect(ax - 2, barY, 4, 12);
    } else {
      text(so.lastResult, PITCH.cx, PITCH.cy + 140, 44, PALETTE.gold, 'center', 900);
    }
    void time;
  }

  function drawBracket(x, y, w) {
    text('HOW THE MARMOTS GOT HERE', x + w / 2, y, 13, PALETTE.muted, 'center', 800);
    BRACKET.forEach((tie, i) => {
      const by = y + 12 + i * 34;
      const isFinal = i === BRACKET.length - 1;
      context.fillStyle = isFinal ? 'rgba(255,217,77,0.16)' : 'rgba(244,248,255,0.06)';
      roundRect(x, by, w, 28, 8);
      context.fill();
      if (isFinal) {
        context.strokeStyle = 'rgba(255,217,77,0.7)';
        context.lineWidth = 1.5;
        context.stroke();
      }
      text(tie.round, x + 12, by + 19, 12, PALETTE.gold, 'left', 800);
      text(`${tie.home} v ${tie.away}`, x + w / 2 + 30, by + 19, 13, PALETTE.text, 'center', 700);
      text(tie.score, x + w - 12, by + 19, 13, isFinal ? PALETTE.accent : PALETTE.muted, 'right', 800);
      if (!isFinal) text('›', x + w / 2, by + 34, 14, PALETTE.muted, 'center', 700);
    });
  }

  function drawTitle(time) {
    context.fillStyle = 'rgba(13,21,38,0.55)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    roundRect(PITCH.cx - 370, 118, 740, 484, 20);
    context.fill();
    context.strokeStyle = 'rgba(255,217,77,0.55)';
    context.lineWidth = 2;
    context.stroke();
    text('TINY CUP', PITCH.cx, 188, 72, PALETTE.gold, 'center', 900);
    text('PENALTY KINGS', PITCH.cx, 222, 28, PALETTE.text, 'center', 800);
    text('THE FINAL · MARMOTS v PENGUINS', PITCH.cx, 246, 15, PALETTE.muted, 'center', 700);
    drawAnimal(PITCH.cx - 150, 300, 0.3, TEAM.MAR, 9, 2.1, Math.abs(Math.sin(time * 3)) * 5);
    drawAnimal(PITCH.cx + 150, 300, Math.PI - 0.3, TEAM.PEN, 9, 2.1, Math.abs(Math.sin(time * 3 + 2)) * 5);
    drawTrophy(PITCH.cx, 298, time);
    text('Milo', PITCH.cx - 150, 352, 14, PALETTE.marBelly, 'center', 700);
    text('Captain Beak', PITCH.cx + 150, 352, 14, PALETTE.penBelly, 'center', 700);
    drawBracket(PITCH.cx - 300, 378, 600);
    context.fillStyle = 'rgba(108,184,255,0.14)';
    roundRect(PITCH.cx - 300, 492, 600, 26, 8);
    context.fill();
    text(`☔ ${WEATHER.label} · ${WEATHER.detail} · Deadlock at ninety? Spot kicks crown the kings.`, PITCH.cx, 510, 13, PALETTE.sky, 'center', 700);
    text('WASD move · Space pass · E through · hold X shoot · Shift sprint · Q switch', PITCH.cx, 540, 15, PALETTE.text, 'center', 600);
    if (Math.floor(time * 1.6) % 2 === 0) {
      text('Press Enter to kick off', PITCH.cx, 572, 24, PALETTE.accent, 'center', 800);
    }
  }

  function drawTrophy(x, y, time) {
    context.save();
    context.translate(x, y);
    context.fillStyle = PALETTE.gold;
    context.beginPath();
    context.moveTo(-34, -44);
    context.lineTo(34, -44);
    context.lineTo(26, 6);
    context.quadraticCurveTo(0, 20, -26, 6);
    context.closePath();
    context.fill();
    context.strokeStyle = PALETTE.gold;
    context.lineWidth = 6;
    context.beginPath();
    context.arc(-40, -28, 13, Math.PI * 0.4, Math.PI * 1.5);
    context.stroke();
    context.beginPath();
    context.arc(40, -28, 13, -Math.PI * 0.5, Math.PI * 0.6);
    context.stroke();
    context.fillRect(-6, 14, 12, 16);
    context.fillRect(-24, 30, 48, 9);
    context.fillStyle = '#fff3c4';
    context.beginPath();
    context.arc(-12, -30, 6, 0, Math.PI * 2);
    context.fill();
    for (let i = 0; i < 5; i += 1) {
      const sx = Math.sin(time * 2 + i * 1.7) * 52;
      const sy = -46 + ((time * 22 + i * 19) % 60);
      text('✦', sx, sy, 14, '#fff3c4', 'center', 700);
    }
    context.restore();
  }

  function drawOver(state, time) {
    context.fillStyle = 'rgba(13,21,38,0.55)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    roundRect(PITCH.cx - 340, 108, 680, 504, 20);
    context.fill();
    context.strokeStyle = 'rgba(255,217,77,0.5)';
    context.lineWidth = 2;
    context.stroke();
    const so = state.shootout;
    text(so ? 'DECIDED ON PENALTIES' : 'FULL TIME', PITCH.cx, 164, 34, PALETTE.text, 'center', 900);
    drawTrophy(PITCH.cx, 244, time);
    text(`MAR ${state.score[0]} — ${state.score[1]} PEN`, PITCH.cx, 340, 42, PALETTE.gold, 'center', 900);
    let winner = state.score[0] > state.score[1] ? TEAM.MAR : state.score[1] > state.score[0] ? TEAM.PEN : TEAM.MAR;
    let verdict = state.score[0] > state.score[1]
      ? 'The marmots hoist the Tiny Cup into the rain!'
      : state.score[1] > state.score[0]
        ? 'The penguins waddle off with the Tiny Cup.'
        : 'Dead level — the little cup belongs to both.';
    if (so) {
      winner = so.winner === -1 ? TEAM.MAR : so.winner;
      const pens = [so.kicks[0].filter(Boolean).length, so.kicks[1].filter(Boolean).length];
      verdict = winner === TEAM.MAR
        ? `Marmots take it ${pens[0]}–${pens[1]} from the spot — Penalty Kings!`
        : `Penguins take it ${pens[1]}–${pens[0]} from the spot — Penalty Kings!`;
      drawShootoutCard(state, PITCH.cx, 414, true);
    }
    text(verdict, PITCH.cx, so ? 492 : 382, 21, PALETTE.text, 'center', 700);
    const poss = possessionOf(state);
    text(`Possession ${poss[0]}%–${poss[1]}% · Shots ${state.stats.shots[0]}–${state.stats.shots[1]} · On target ${state.stats.onTarget[0]}–${state.stats.onTarget[1]}`, PITCH.cx, so ? 518 : 410, 15, PALETTE.muted, 'center', 600);
    drawAnimal(PITCH.cx - 240, 300, 0.4, winner, 9, 1.6, Math.abs(Math.sin(time * 6)) * 8);
    drawAnimal(PITCH.cx + 240, 300, Math.PI - 0.4, winner, 8, 1.6, Math.abs(Math.sin(time * 6 + 1.5)) * 8);
    if (Math.floor(time * 1.6) % 2 === 0) {
      text('Press Enter to play again', PITCH.cx, 560, 24, PALETTE.accent, 'center', 800);
    }
  }

  function drawPaused() {
    context.fillStyle = 'rgba(13,21,38,0.6)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    text('PAUSED', PITCH.cx, PITCH.cy - 8, 54, PALETTE.text, 'center', 900);
    text('Catch your breath — press P when the rain calls again', PITCH.cx, PITCH.cy + 36, 22, PALETTE.muted, 'center', 600);
  }

  function draw(state, screen, time) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawStands(time, state.phase === 'goal' || screen === SCREEN_OVER);
    drawPitch(state);
    drawGoal(true);
    drawGoal(false);
    drawSplashes(state);
    drawPlayers(state, time);
    drawBall(state);
    drawRain(time);
    drawConfetti(state);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHud(state, screen);
    drawGoalBanner(state);
    if (state.phase === 'shootout') drawShootout(state, time);
    if (screen === SCREEN_TITLE) drawTitle(time);
    else if (screen === SCREEN_OVER) drawOver(state, time);
    else if (screen === SCREEN_PAUSED) drawPaused();
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toLogical };
}
