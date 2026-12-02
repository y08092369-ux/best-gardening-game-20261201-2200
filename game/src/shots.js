// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh world for a fixed time, steered by a simple
// autopilot (harvest ripe crops, water thirsty beds, clear weeds and pests,
// plant empty beds), so the frame is what a real game looks like and the same
// seed always gives the same frame.
import { CROPS, SEED_REFILL, STEP, plotRect } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 25;
const PLAY_SECONDS = 45;

/** One autopilot decision: the best single click right now, or null. */
function autopilot(state, world, cropCursor) {
  const plots = state.plots;
  // 1. Harvest anything ripe.
  for (let i = 0; i < plots.length; i += 1) {
    if (world.isRipe(plots[i])) return { tool: 'hand', plot: i };
  }
  // 2. Water the thirstiest planted bed.
  let driest = -1;
  let driestWater = 0.4;
  for (let i = 0; i < plots.length; i += 1) {
    const p = plots[i];
    if (p.crop >= 0 && !p.withered && p.water < driestWater) {
      driestWater = p.water;
      driest = i;
    }
  }
  if (driest >= 0) return { tool: 'water', plot: driest };
  // 3. Clear weeds, pests and withered crops.
  for (let i = 0; i < plots.length; i += 1) {
    const p = plots[i];
    if (p.withered || p.weed || p.pest) return { tool: 'shovel', plot: i };
  }
  // 4. Plant an empty bed, rotating crops so the beds show variety. Buying a
  // refill when out of a seed is part of the game, so the pilot buys too.
  for (let i = 0; i < plots.length; i += 1) {
    const p = plots[i];
    if (p.crop < 0 && !p.withered) {
      for (let k = 0; k < CROPS.length; k += 1) {
        const c = (cropCursor.value + k) % CROPS.length;
        if (state.seeds[c] > 0 || state.coins >= CROPS[c].cost * SEED_REFILL) {
          cropCursor.value = c + 1;
          return { tool: 'seed' + c, plot: i };
        }
      }
    }
  }
  return null;
}

/** Run the world forward `seconds`, one autopilot click every half second. */
function runFor(world, seconds, tend) {
  const cursor = { value: 0 };
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    let clicks = [];
    if (tend && i % 30 === 0) {
      const click = autopilot(world.state, world, cursor);
      if (click !== null) clicks = [click];
    }
    if (world.step(STEP, clicks) & EVENT_OVER) break;
  }
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start)
 * and return the screen to draw over it, the best score to show, the tool the
 * gardener holds and where the cursor rests.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    runFor(world, START_SECONDS, true);
    return { screen: SCREEN_TITLE, best: 0, tool: 'water', mouse: { x: 640, y: 300, inside: true } };
  }
  if (name === 'play') {
    runFor(world, PLAY_SECONDS, true);
    // Rest the watering can over a thirsty planted bed, as a player would.
    let target = -1;
    for (let i = 0; i < world.state.plots.length; i += 1) {
      const p = world.state.plots[i];
      if (p.crop >= 0 && !p.withered && p.water < 0.5) { target = i; break; }
    }
    if (target < 0) target = 7;
    const r = plotRect(target);
    return {
      screen: SCREEN_PLAY,
      best: world.state.score,
      tool: 'water',
      mouse: { x: r.x + r.w / 2, y: r.y + r.h / 2, inside: true },
    };
  }
  // End: tend the garden well into the year, then neglect it until the year ends.
  runFor(world, 100, true);
  runFor(world, 600, false);
  const over = world.state.over;
  return {
    screen: over ? SCREEN_OVER : SCREEN_PLAY,
    best: world.state.score,
    tool: 'hand',
    mouse: { x: 640, y: 300, inside: true },
  };
}
