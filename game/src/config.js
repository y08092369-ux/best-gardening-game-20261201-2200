// SUNPETAL GARDEN — tuning, palette and layout. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule
// below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Seconds in each season; four seasons make one full game. */
export const SEASON_LEN = 60;
export const DAYS_PER_SEASON = 7;
export const SEASONS = [
  { name: 'Spring', color: '#7ec850', growth: 1.0, dry: 1.0, pest: 0.6 },
  { name: 'Summer', color: '#f2b134', growth: 1.1, dry: 1.7, pest: 1.6 },
  { name: 'Autumn', color: '#e07b39', growth: 0.8, dry: 0.8, pest: 0.8 },
  { name: 'Winter', color: '#7fb2d9', growth: 0.5, dry: 0.5, pest: 0.3 },
];

export const WEATHERS = ['sunny', 'cloudy', 'rain'];
export const WEATHER_MIN = 10;
export const WEATHER_MAX = 16;

/** Garden bed geometry: 5 columns x 4 rows of plots. */
export const GARDEN = { x: 92, y: 84, cols: 5, rows: 4, plotW: 208, plotH: 120, gapX: 14, gapY: 14 };
export const PLOT_COUNT = GARDEN.cols * GARDEN.rows;

/** Bottom toolbar: seed packets, tools, harvest basket. */
export const TOOLBAR = { y: 620, height: 86 };
export const PACKET = { w: 96, h: 64, gap: 10 };

export function plotRect(index) {
  const col = index % GARDEN.cols;
  const row = Math.floor(index / GARDEN.cols);
  return {
    x: GARDEN.x + col * (GARDEN.plotW + GARDEN.gapX),
    y: GARDEN.y + row * (GARDEN.plotH + GARDEN.gapY),
    w: GARDEN.plotW,
    h: GARDEN.plotH,
  };
}

export function packetRect(index) {
  return {
    x: GARDEN.x + index * (PACKET.w + PACKET.gap),
    y: TOOLBAR.y + 10,
    w: PACKET.w,
    h: PACKET.h,
  };
}

export const TOOL_BUTTONS = [
  { id: 'water', label: 'Water', key: 'W' },
  { id: 'hand', label: 'Harvest', key: 'H' },
  { id: 'shovel', label: 'Shovel', key: 'X' },
];

export function toolRect(index) {
  const x0 = GARDEN.x + 5 * (PACKET.w + PACKET.gap) + 18;
  return { x: x0 + index * 108, y: TOOLBAR.y + 10, w: 98, h: PACKET.h };
}

/** Crops: id, name, seed price, growth stages, seconds per stage, sell price, colours. */
export const CROPS = [
  { id: 'tomato', name: 'Tomato', cost: 5, stages: 3, stageTime: 9, sell: 12, leaf: '#3f9e4d', fruit: '#e14b3a' },
  { id: 'carrot', name: 'Carrot', cost: 4, stages: 3, stageTime: 8, sell: 10, leaf: '#4caf50', fruit: '#ef7d2e' },
  { id: 'berry', name: 'Strawberry', cost: 8, stages: 4, stageTime: 10, sell: 18, leaf: '#2f8f3e', fruit: '#e8355a' },
  { id: 'sunflower', name: 'Sunflower', cost: 6, stages: 4, stageTime: 11, sell: 16, leaf: '#3d8b40', fruit: '#f7c948' },
  { id: 'pumpkin', name: 'Pumpkin', cost: 10, stages: 5, stageTime: 12, sell: 25, leaf: '#2e7d32', fruit: '#ef8f2e' },
];

export const START_COINS = 40;
export const START_SEEDS = 4;
export const SEED_REFILL = 3;
/** Seconds a ripe crop waits to be picked before it withers. */
export const RIPE_WINDOW = 25;
/** Seconds a pest left alone takes to eat its crop. */
export const PEST_EAT_TIME = 15;
/** Harvests within this many seconds chain into a combo. */
export const COMBO_WINDOW = 4;

export const PALETTE = {
  skyTop: '#a8d8ea',
  skyBottom: '#e8f6df',
  grass: '#79bd58',
  grassDark: '#63a848',
  fence: '#a9805a',
  soilDry: '#9c6b43',
  soilWet: '#6e4423',
  soilEdge: '#5d3a1e',
  panel: '#fff8e7',
  panelEdge: '#d9c49a',
  text: '#3a2a18',
  muted: '#7a6a52',
  gold: '#f2b134',
  water: '#4aa8dd',
  topbar: '#fdf6e3',
  danger: '#d94f3d',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'sunpetal-garden.best';
