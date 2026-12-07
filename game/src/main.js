// Boot plus the single heartbeat loop: keys and pointer are sampled
// each frame, the match ticks in fixed sixtieths (catching up after a
// slow frame, idling through a fast one), and the painter draws the
// result. Four screens share the stage — bracket title, live play,
// pause, and full time — with level finals detouring through spot
// kicks first. Events turn into sound here; the world stays mute.
//
// ?seed=N fixes the match's randomness. ?shot=start|play|end (with
// &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.
import { STEP, TEAM } from './config.js';
import { createRandom } from './random.js';
import {
  createWorld, EVENT_GOAL, EVENT_KICK, EVENT_OVER, EVENT_PASS,
  EVENT_POST, EVENT_SAVE, EVENT_SHOOTOUT, EVENT_TACKLE, EVENT_WHISTLE,
} from './world.js';
import {
  ACTION_CLICK_PASS, ACTION_CONFIRM, ACTION_PASS, ACTION_PAUSE,
  ACTION_SWITCH, ACTION_THROUGH, createInput,
} from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();
window.addEventListener('keydown', () => audio.unlock());
canvas.addEventListener('pointerdown', () => audio.unlock());

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.time);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, renderer.toLogical);
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();

  function announce(message) { status.textContent = message; }

  function startMatch() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.whistle(false);
    announce('We are under way in the rain — marmots versus penguins for the Tiny Cup.');
  }

  function handleEvents(events) {
    if (events & EVENT_GOAL) {
      audio.goal();
      const who = world.state.lastScorer === TEAM.MAR ? 'Goal for the marmots!' : 'Goal for the penguins.';
      announce(`${who} ${world.state.scorerName} scores. Marmots ${world.state.score[0]}, penguins ${world.state.score[1]}.`);
    }
    if (events & EVENT_SHOOTOUT) {
      audio.shootout();
      announce('Ninety minutes cannot split them — penalties will crown the kings.');
    }
    if (events & EVENT_KICK) audio.kick(world.state.kickPower);
    else if (events & EVENT_PASS) audio.pass();
    if (events & EVENT_POST) audio.post();
    if (events & EVENT_SAVE) audio.save();
    if (events & EVENT_TACKLE) audio.kick(0.18);
    if (events & EVENT_OVER) {
      audio.whistle(true);
      screen = SCREEN_OVER;
      const so = world.state.shootout;
      if (so) {
        const pens = [so.kicks[0].filter(Boolean).length, so.kicks[1].filter(Boolean).length];
        announce(`The shootout settles it: marmots ${pens[0]}, penguins ${pens[1]} from the spot.`);
      } else {
        announce(`Full time. Marmots ${world.state.score[0]}, penguins ${world.state.score[1]}.`);
      }
    } else if (events & EVENT_WHISTLE) {
      audio.whistle(false);
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startMatch();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    return actions;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = handleActions();
    if (screen === SCREEN_PLAY) {
      const v = input.vector();
      const stepInput = {
        dx: v.dx, dy: v.dy,
        sprint: input.sprinting(),
        pass: Boolean(actions & ACTION_PASS),
        through: Boolean(actions & ACTION_THROUGH),
        clickPass: Boolean(actions & ACTION_CLICK_PASS),
        shootHeld: input.shootHeld(),
        shootReleased: input.takeShootRelease(),
        switchPlayer: Boolean(actions & ACTION_SWITCH),
        mouseX: input.mouse.x, mouseY: input.mouse.y, mouseActive: input.mouse.active,
      };
      let first = true;
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        const inp = first ? stepInput : { ...stepInput, pass: false, through: false, clickPass: false, shootReleased: false, switchPlayer: false };
        first = false;
        handleEvents(world.step(STEP, inp));
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) world.step(STEP, null);
    }
    renderer.draw(world.state, screen, now / 1000);
  }
  requestAnimationFrame(frame);
}

if (shot !== null) runShot(shot);
else runGame();
