// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between four screens: title, play,
// paused and game over.
//
// ?seed=N fixes the weather and spawn pattern. ?shot=start|play|end (with
// &seed=N) stages that scene instead of running the loop, paints it twice and
// sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP, plotRect } from './config.js';
import { createRandom } from './random.js';
import {
  EVENT_CLEAR, EVENT_DENY, EVENT_HARVEST, EVENT_OVER, EVENT_PEST,
  EVENT_PLANT, EVENT_SEASON, EVENT_WATER, EVENT_WITHER, createWorld,
} from './world.js';
import {
  ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput,
} from './input.js';
import { createAudio } from './audio.js';
import {
  SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, createRenderer,
  hitPacket, hitPlot, hitTool,
} from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
// Debug hook for play-tests: read-only view of the live world state.
window.__world = world;
const renderer = createRenderer(canvas);
const audio = createAudio();
const particles = [];

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, {
      tool: scene.tool, mouse: scene.mouse, particles, best: scene.best,
    });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let tool = 'water';
  let muted = false;

  // A lively garden behind the title panel, like the start screenshot.
  stageShot('start', world);

  function announce(message) {
    status.textContent = message;
  }

  function spawnParticle(x, y, text, color) {
    particles.push({ x, y, text, color, life: 1.2, maxLife: 1.2 });
  }

  function playEvent(events) {
    if (events & EVENT_PLANT) audio.plant();
    if (events & EVENT_WATER) audio.water();
    if (events & EVENT_HARVEST) audio.harvest(world.state.combo);
    if (events & EVENT_CLEAR) audio.clear();
    if (events & EVENT_DENY) audio.deny();
    if (events & EVENT_SEASON) audio.season();
    if (events & EVENT_PEST) audio.pest();
    if (events & EVENT_WITHER) audio.wither();
  }

  function startGame() {
    world.reset();
    particles.length = 0;
    tool = 'water';
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Plant seeds, water them, harvest when ripe.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    audio.over();
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(`Harvest complete. Score ${world.state.score}. Best ${best}.`);
  }

  /** Turn the ordered input events into tool picks and world clicks. */
  function resolveEvents(events) {
    const worldClicks = [];
    for (const event of events) {
      if (event.kind === 'tool') {
        tool = event.tool;
        continue;
      }
      const packet = hitPacket(event.x, event.y);
      if (packet >= 0) {
        tool = 'seed' + packet;
        audio.plant();
        continue;
      }
      const toolId = hitTool(event.x, event.y);
      if (toolId !== null) {
        tool = toolId;
        continue;
      }
      const plot = hitPlot(event.x, event.y);
      if (plot >= 0) worldClicks.push({ tool, plot });
    }
    return worldClicks;
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      muted = !muted;
      audio.setMuted(muted);
      announce(muted ? 'Muted.' : 'Sound on.');
    }
    if (screen === SCREEN_TITLE) {
      if (actions & ACTION_CONFIRM) startGame();
    } else if (screen === SCREEN_OVER) {
      if (actions & (ACTION_CONFIRM | ACTION_RESTART)) startGame();
    } else if (screen === SCREEN_PLAY) {
      if (actions & ACTION_PAUSE) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      }
    } else if (screen === SCREEN_PAUSED) {
      if (actions & (ACTION_PAUSE | ACTION_CONFIRM)) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
  }

  function step(clicks) {
    const scoreBefore = world.state.score;
    const events = world.step(STEP, clicks);
    if (events & EVENT_HARVEST) {
      const lastClick = clicks[clicks.length - 1];
      if (lastClick !== undefined) {
        const rect = plotRect(lastClick.plot);
        spawnParticle(rect.x + rect.w / 2, rect.y + 24, `+${world.state.score - scoreBefore}`, '#c47f17');
      }
    }
    playEvent(events);
    if (events & EVENT_OVER) endGame();
    return events;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    for (const p of particles) p.life -= dt;
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      if (particles[i].life <= 0) particles.splice(i, 1);
      else particles[i].y -= dt * 30;
    }
    handleActions();
    const events = input.takeEvents();
    const clicked = events.some((event) => event.kind === 'click');
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      if (clicked) {
        audio.unlock();
        startGame();
      } else if (screen === SCREEN_TITLE) {
        accumulator += dt;
        while (accumulator >= STEP) {
          world.step(STEP, []);
          accumulator -= STEP;
        }
      }
    } else if (screen === SCREEN_PLAY) {
      if (clicked) audio.unlock();
      const worldClicks = resolveEvents(events);
      accumulator += dt;
      let first = true;
      while (accumulator >= STEP) {
        step(first ? worldClicks : []);
        first = false;
        accumulator -= STEP;
      }
    }
    renderer.draw(world.state, screen, { tool, mouse: input.mouse, particles, best });
  }

  // Leaving the tab pauses a running game rather than letting crops dry unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Sunpetal Garden. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
