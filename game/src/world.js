// The game's rules and state, with no drawing and no browser in it: the garden
// beds, crops, water, weeds, pests, seasons, weather, coins, score and combo.
// step() advances one fixed step and returns what happened as bit flags, so the
// caller can react without the world knowing about screens or sound. Nothing
// here allocates after createWorld returns.
import {
  COMBO_WINDOW, CROPS, DAYS_PER_SEASON, PEST_EAT_TIME, PLOT_COUNT,
  RIPE_WINDOW, SEASONS, SEASON_LEN, SEED_REFILL, START_COINS, START_SEEDS,
  WEATHERS, WEATHER_MAX, WEATHER_MIN,
} from './config.js';

export const EVENT_PLANT = 1;
export const EVENT_WATER = 2;
export const EVENT_HARVEST = 4;
export const EVENT_CLEAR = 8;
export const EVENT_SEASON = 16;
export const EVENT_OVER = 32;
export const EVENT_WITHER = 64;
export const EVENT_PEST = 128;
export const EVENT_BUY = 256;
export const EVENT_DENY = 512;

export function createWorld(random) {
  const plots = [];
  for (let index = 0; index < PLOT_COUNT; index += 1) {
    plots.push({ crop: -1, growth: 0, water: 0.6, weed: false, pest: false, pestTime: 0, ripeTime: 0, withered: false });
  }
  const state = {
    plots,
    seeds: CROPS.map(() => START_SEEDS),
    harvest: CROPS.map(() => 0),
    coins: START_COINS,
    score: 0,
    combo: 0,
    bestCombo: 0,
    season: 0,
    seasonTime: 0,
    weather: 'sunny',
    weatherTimer: WEATHER_MIN + random() * (WEATHER_MAX - WEATHER_MIN),
    weedTimer: 6 + random() * 4,
    pestTimer: 10 + random() * 6,
    time: 0,
    over: false,
    lastHarvest: -100,
    stats: { planted: 0, harvested: 0, watered: 0, cleared: 0, earned: 0 },
  };

  function reset() {
    for (const plot of plots) {
      plot.crop = -1; plot.growth = 0; plot.water = 0.6;
      plot.weed = false; plot.pest = false; plot.pestTime = 0; plot.ripeTime = 0; plot.withered = false;
    }
    state.seeds = CROPS.map(() => START_SEEDS);
    state.harvest = CROPS.map(() => 0);
    state.coins = START_COINS;
    state.score = 0;
    state.combo = 0;
    state.bestCombo = 0;
    state.season = 0;
    state.seasonTime = 0;
    state.weather = 'sunny';
    state.weatherTimer = WEATHER_MIN + random() * (WEATHER_MAX - WEATHER_MIN);
    state.weedTimer = 6 + random() * 4;
    state.pestTimer = 10 + random() * 6;
    state.time = 0;
    state.over = false;
    state.lastHarvest = -100;
    state.stats = { planted: 0, harvested: 0, watered: 0, cleared: 0, earned: 0 };
  }

  function day() {
    return Math.min(DAYS_PER_SEASON, 1 + Math.floor(state.seasonTime / (SEASON_LEN / DAYS_PER_SEASON)));
  }

  function stageOf(plot) {
    if (plot.crop < 0) return -1;
    const crop = CROPS[plot.crop];
    return Math.min(crop.stages, Math.floor(plot.growth * crop.stages));
  }

  function isRipe(plot) {
    return plot.crop >= 0 && !plot.withered && plot.growth >= 1;
  }

  /** Plant, water, harvest or clear one plot with the selected tool. Returns events. */
  function applyTool(tool, index) {
    if (state.over || index < 0 || index >= PLOT_COUNT) return 0;
    const plot = plots[index];
    if (tool === 'water') {
      plot.water = 1;
      state.stats.watered += 1;
      return EVENT_WATER;
    }
    if (tool === 'hand') {
      if (!isRipe(plot)) return EVENT_DENY;
      const crop = CROPS[plot.crop];
      const now = state.time;
      state.combo = now - state.lastHarvest <= COMBO_WINDOW ? state.combo + 1 : 1;
      state.lastHarvest = now;
      if (state.combo > state.bestCombo) state.bestCombo = state.combo;
      const mult = Math.min(3, 1 + 0.25 * (state.combo - 1));
      const gained = Math.round(crop.sell * 10 * mult);
      state.score += gained;
      state.coins += crop.sell;
      state.harvest[plot.crop] += 1;
      state.stats.harvested += 1;
      state.stats.earned += crop.sell;
      plot.crop = -1; plot.growth = 0; plot.ripeTime = 0;
      return EVENT_HARVEST;
    }
    if (tool === 'shovel') {
      if (plot.withered || plot.weed || plot.pest || plot.crop >= 0) {
        plot.crop = -1; plot.growth = 0; plot.weed = false; plot.pest = false;
        plot.pestTime = 0; plot.ripeTime = 0; plot.withered = false;
        state.stats.cleared += 1;
        return EVENT_CLEAR;
      }
      return EVENT_DENY;
    }
    if (tool.startsWith('seed')) {
      const cropIndex = Number.parseInt(tool.slice(4), 10);
      if (plot.crop >= 0 || plot.withered) return EVENT_DENY;
      if (state.seeds[cropIndex] <= 0) {
        const price = CROPS[cropIndex].cost * SEED_REFILL;
        if (state.coins < price) return EVENT_DENY;
        state.coins -= price;
        state.seeds[cropIndex] += SEED_REFILL;
      }
      state.seeds[cropIndex] -= 1;
      plot.crop = cropIndex;
      plot.growth = 0;
      plot.ripeTime = 0;
      state.stats.planted += 1;
      return EVENT_PLANT;
    }
    return 0;
  }

  function pickWeather() {
    const roll = random();
    state.weather = roll < 0.5 ? 'sunny' : roll < 0.8 ? 'cloudy' : 'rain';
    state.weatherTimer = WEATHER_MIN + random() * (WEATHER_MAX - WEATHER_MIN);
    if (state.weather === 'rain') {
      for (const plot of plots) plot.water = 1;
    }
  }

  function spawnWeed() {
    const candidates = [];
    for (let i = 0; i < plots.length; i += 1) if (!plots[i].weed) candidates.push(i);
    if (candidates.length === 0) return;
    plots[candidates[Math.floor(random() * candidates.length)]].weed = true;
  }

  function spawnPest() {
    const candidates = [];
    for (let i = 0; i < plots.length; i += 1) {
      const p = plots[i];
      if (p.crop >= 0 && !p.withered && !p.pest && stageOf(p) >= 1) candidates.push(i);
    }
    if (candidates.length === 0) return;
    const plot = plots[candidates[Math.floor(random() * candidates.length)]];
    plot.pest = true;
    plot.pestTime = 0;
  }

  /** One fixed step. `clicks` is an array of { tool, plot } to apply this step. */
  function step(dt, clicks) {
    let events = 0;
    if (state.over) return events;
    state.time += dt;

    for (const click of clicks) events |= applyTool(click.tool, click.plot);

    // Weather and season.
    state.weatherTimer -= dt;
    if (state.weatherTimer <= 0) pickWeather();
    state.seasonTime += dt;
    if (state.seasonTime >= SEASON_LEN) {
      state.season += 1;
      state.seasonTime = 0;
      if (state.season >= SEASONS.length) {
        state.over = true;
        return events | EVENT_OVER;
      }
      events |= EVENT_SEASON;
    }

    // Spawns.
    state.weedTimer -= dt;
    if (state.weedTimer <= 0) {
      spawnWeed();
      state.weedTimer = 5 + random() * 5;
    }
    state.pestTimer -= dt;
    if (state.pestTimer <= 0) {
      if (random() < SEASONS[state.season].pest) spawnPest();
      state.pestTimer = 8 + random() * 7;
    }

    // Combo decay.
    if (state.combo > 0 && state.time - state.lastHarvest > COMBO_WINDOW) state.combo = 0;

    const season = SEASONS[state.season];
    const rainBonus = state.weather === 'rain' ? 1.1 : 1;
    for (const plot of plots) {
      // Soil dries; rain keeps it soaked.
      if (state.weather === 'rain') plot.water = 1;
      else plot.water = Math.max(0, plot.water - (dt * season.dry) / 40);

      if (plot.crop < 0) continue;
      if (plot.withered) continue;
      if (isRipe(plot)) {
        plot.ripeTime += dt;
        if (plot.ripeTime > RIPE_WINDOW) {
          plot.withered = true;
          events |= EVENT_WITHER;
        }
        continue;
      }
      if (plot.pest) {
        plot.pestTime += dt;
        if (plot.pestTime > PEST_EAT_TIME) {
          plot.withered = true;
          plot.pest = false;
          events |= EVENT_WITHER;
        }
      }
      const waterFactor = plot.water <= 0 ? 0 : plot.water > 0.5 ? 1 : plot.water > 0.2 ? 0.6 : 0.25;
      const rate = season.growth * rainBonus * waterFactor * (plot.weed ? 0.5 : 1) * (plot.pest ? 0.4 : 1);
      const crop = CROPS[plot.crop];
      plot.growth = Math.min(1, plot.growth + (dt * rate) / (crop.stages * crop.stageTime));
    }
    return events;
  }

  reset();
  return { state, reset, step, applyTool, day, stageOf, isRipe };
}
