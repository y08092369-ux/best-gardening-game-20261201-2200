// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred, the margin filled
// with the backdrop colour. Flat vector garden art, canvas text for the HUD and
// the panels. Text that holds a number is rebuilt only when the number changes,
// so a frame allocates nothing.
import {
  CROPS, FIELD, FONT, GARDEN, PALETTE, SEASONS, SEASON_LEN, TOOLBAR, TOOL_BUTTONS,
  packetRect, plotRect, toolRect,
} from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 640, top: 150, line: 32, bottom: 64 };

function cachedLabel(prefix) {
  let value = null;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

function inside(x, y, r) {
  return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('Score ');
  const coinsLabel = cachedLabel('Coins ');
  const bestLabel = cachedLabel('Best ');
  const finalLabel = cachedLabel('Score ');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `bold ${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }
  function plain(value, x, y, size, color, align) {
    if (!fonts.has('p' + size)) fonts.set('p' + size, `${size}px ${FONT}`);
    context.font = fonts.get('p' + size);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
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

  function drawSky(state, time) {
    const grad = context.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, PALETTE.skyTop);
    grad.addColorStop(1, PALETTE.skyBottom);
    context.fillStyle = grad;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Sun.
    context.fillStyle = '#ffd94d';
    context.beginPath();
    context.arc(1180, 52, 30, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(255, 217, 77, 0.35)';
    context.beginPath();
    context.arc(1180, 52, 44, 0, Math.PI * 2);
    context.fill();
    // Drifting clouds.
    context.fillStyle = 'rgba(255,255,255,0.9)';
    for (let i = 0; i < 3; i += 1) {
      const cx = ((time * (6 + i * 3) + i * 430) % 1500) - 110;
      const cy = 30 + i * 22;
      context.beginPath();
      context.arc(cx, cy, 22, 0, Math.PI * 2);
      context.arc(cx + 24, cy + 4, 17, 0, Math.PI * 2);
      context.arc(cx - 24, cy + 5, 15, 0, Math.PI * 2);
      context.fill();
    }
    // Grass and fence.
    context.fillStyle = PALETTE.grass;
    context.fillRect(0, 72, FIELD.width, FIELD.height - 72);
    context.fillStyle = PALETTE.grassDark;
    for (let x = 0; x < FIELD.width; x += 46) {
      context.fillRect(x, 76, 18, 5);
    }
    context.fillStyle = PALETTE.fence;
    context.fillRect(0, 66, FIELD.width, 6);
    for (let x = 20; x < FIELD.width; x += 90) context.fillRect(x, 58, 8, 16);
  }

  function drawCrop(plot, rect, time) {
    const crop = CROPS[plot.crop];
    const cx = rect.x + rect.w / 2;
    const soilY = rect.y + rect.h - 22;
    const stage = Math.min(crop.stages, Math.floor(plot.growth * crop.stages));
    const ripe = plot.growth >= 1;
    const tall = crop.id === 'sunflower' ? 1.6 : crop.id === 'pumpkin' ? 0.8 : 1;
    const h = (16 + stage * 13) * tall;
    if (stage === 0) {
      // Seeds in the soil — pale so they read on wet and dry soil alike.
      context.fillStyle = '#e8d9a8';
      for (let i = 0; i < 3; i += 1) {
        context.beginPath();
        context.arc(cx - 18 + i * 18, soilY - 4, 3.5, 0, Math.PI * 2);
        context.fill();
      }
      return;
    }
    // Stem.
    context.strokeStyle = crop.leaf;
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(cx, soilY);
    context.lineTo(cx, soilY - h);
    context.stroke();
    // Leaves.
    context.fillStyle = crop.leaf;
    const leafY = soilY - h * 0.55;
    context.beginPath();
    context.ellipse(cx - 12, leafY, 13, 6, -0.5, 0, Math.PI * 2);
    context.ellipse(cx + 12, leafY + 4, 13, 6, 0.5, 0, Math.PI * 2);
    context.fill();
    if (stage >= 2) {
      context.beginPath();
      context.ellipse(cx - 10, soilY - h * 0.85, 11, 5, -0.6, 0, Math.PI * 2);
      context.ellipse(cx + 10, soilY - h * 0.8, 11, 5, 0.6, 0, Math.PI * 2);
      context.fill();
    }
    // Fruit from stage 2 on; brightest when ripe.
    if (stage >= 2) {
      const fruits = crop.id === 'pumpkin' ? [[0, -6, 15]] : crop.id === 'sunflower'
        ? [[0, -h - 4, 13]] : [[-14, -h * 0.7, 7], [12, -h * 0.85, 7], [0, -h * 0.5, 6]];
      context.fillStyle = crop.fruit;
      for (const [fx, fy, fr] of fruits) {
        context.beginPath();
        context.arc(cx + fx, soilY + fy, fr * (ripe ? 1.15 : 0.8), 0, Math.PI * 2);
        context.fill();
      }
      if (crop.id === 'sunflower') {
        context.fillStyle = '#6b4423';
        context.beginPath();
        context.arc(cx, soilY - h - 4, 6, 0, Math.PI * 2);
        context.fill();
      }
      if (crop.id === 'carrot') {
        // Orange roots poking out of the soil.
        context.fillStyle = crop.fruit;
        for (let i = 0; i < 3; i += 1) {
          context.beginPath();
          context.moveTo(cx - 20 + i * 20, soilY - 2);
          context.lineTo(cx - 14 + i * 20, soilY - 2);
          context.lineTo(cx - 17 + i * 20, soilY + 12);
          context.closePath();
          context.fill();
        }
      }
    }
    if (ripe) {
      // Sparkle on ripe crops.
      const tw = 0.5 + 0.5 * Math.sin(time * 5 + rect.x);
      context.fillStyle = `rgba(255, 240, 150, ${0.5 * tw + 0.3})`;
      context.beginPath();
      context.arc(cx - 24, soilY - h - 8, 3, 0, Math.PI * 2);
      context.arc(cx + 26, soilY - h * 0.6, 3, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawPlot(plot, index, time) {
    const rect = plotRect(index);
    const ripe = plot.crop >= 0 && !plot.withered && plot.growth >= 1;
    // Ripe glow.
    if (ripe) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 4);
      context.strokeStyle = `rgba(242, 177, 52, ${0.55 + 0.4 * pulse})`;
      context.lineWidth = 4;
      roundRect(rect.x - 3, rect.y - 3, rect.w + 6, rect.h + 6, 12);
      context.stroke();
    }
    // Soil.
    context.fillStyle = plot.water > 0.4 ? PALETTE.soilWet : PALETTE.soilDry;
    roundRect(rect.x, rect.y, rect.w, rect.h, 10);
    context.fill();
    context.strokeStyle = PALETTE.soilEdge;
    context.lineWidth = 2;
    context.stroke();
    // Dry cracks.
    if (plot.water < 0.25) {
      context.strokeStyle = 'rgba(93, 58, 30, 0.7)';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(rect.x + 30, rect.y + rect.h - 18);
      context.lineTo(rect.x + 46, rect.y + rect.h - 34);
      context.lineTo(rect.x + 60, rect.y + rect.h - 24);
      context.moveTo(rect.x + rect.w - 50, rect.y + rect.h - 16);
      context.lineTo(rect.x + rect.w - 34, rect.y + rect.h - 32);
      context.stroke();
    }
    // Water drop when thirsty.
    if (plot.crop >= 0 && plot.water < 0.25 && !plot.withered) {
      context.fillStyle = PALETTE.water;
      context.beginPath();
      context.arc(rect.x + rect.w - 16, rect.y + 16, 7, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#fff';
      context.font = 'bold 12px ' + FONT;
      context.textAlign = 'center';
      context.fillText('!', rect.x + rect.w - 16, rect.y + 20);
    }
    if (plot.withered) {
      // Grey drooping plant.
      const cx = rect.x + rect.w / 2;
      const soilY = rect.y + rect.h - 22;
      context.strokeStyle = '#8a7a5a';
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(cx, soilY);
      context.quadraticCurveTo(cx + 14, soilY - 18, cx + 4, soilY - 30);
      context.stroke();
      context.fillStyle = '#a08c62';
      context.beginPath();
      context.ellipse(cx + 8, soilY - 28, 12, 5, 0.6, 0, Math.PI * 2);
      context.fill();
      plain('withered', cx, rect.y + 20, 13, '#e8dcc0', 'center');
      return;
    }
    if (plot.crop >= 0) drawCrop(plot, rect, time);
    // Weeds.
    if (plot.weed) {
      context.fillStyle = '#2f7d32';
      for (let i = 0; i < 3; i += 1) {
        const wx = rect.x + 24 + i * 14;
        const wy = rect.y + rect.h - 26;
        context.beginPath();
        context.moveTo(wx - 6, wy);
        context.lineTo(wx, wy - 20 - (i % 2) * 5);
        context.lineTo(wx + 6, wy);
        context.closePath();
        context.fill();
      }
    }
    // Pests (aphids).
    if (plot.pest) {
      context.fillStyle = '#2b2b2b';
      for (let i = 0; i < 3; i += 1) {
        const wob = Math.sin(time * 6 + i * 2) * 3;
        context.beginPath();
        context.arc(rect.x + 40 + i * 22 + wob, rect.y + 26 + (i % 2) * 10, 4, 0, Math.PI * 2);
        context.fill();
      }
      plain('aphids!', rect.x + rect.w / 2, rect.y + 18, 13, '#fff', 'center');
    }
    // Growth bar for planted, unripe crops.
    if (plot.crop >= 0 && plot.growth < 1) {
      const bw = 60;
      const bx = rect.x + (rect.w - bw) / 2;
      const by = rect.y + rect.h - 10;
      context.fillStyle = 'rgba(0,0,0,0.35)';
      context.fillRect(bx, by, bw, 5);
      context.fillStyle = '#a5e08a';
      context.fillRect(bx, by, bw * plot.growth, 5);
    }
  }

  function drawWeather(state, time) {
    if (state.weather !== 'rain') return;
    const snowy = state.season === 3;
    context.strokeStyle = snowy ? 'rgba(255,255,255,0.9)' : 'rgba(120,180,230,0.8)';
    context.lineWidth = snowy ? 3 : 2;
    for (let i = 0; i < 40; i += 1) {
      const x = (i * 137 + time * (snowy ? 30 : 260)) % (FIELD.width + 40) - 20;
      const y = (i * 211 + time * (snowy ? 60 : 520)) % (FIELD.height + 20) - 10;
      context.beginPath();
      if (snowy) {
        context.arc(x, y, 3, 0, Math.PI * 2);
        context.stroke();
      } else {
        context.moveTo(x, y);
        context.lineTo(x - 4, y + 14);
        context.stroke();
      }
    }
  }

  function drawTopBar(state) {
    context.fillStyle = PALETTE.topbar;
    context.fillRect(0, 0, FIELD.width, 72);
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(0, 72, FIELD.width, 2);
    // Title with a little flower.
    context.fillStyle = '#e8355a';
    context.beginPath();
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      context.arc(36 + Math.cos(a) * 7, 30 + Math.sin(a) * 7, 5, 0, Math.PI * 2);
    }
    context.fill();
    context.fillStyle = '#f7c948';
    context.beginPath();
    context.arc(36, 30, 5, 0, Math.PI * 2);
    context.fill();
    text('SUNPETAL GARDEN', 56, 40, 26, PALETTE.text, 'left');
    // Season calendar: four chips + day + progress.
    const season = SEASONS[Math.min(state.season, SEASONS.length - 1)];
    const chipW = 92;
    const chipX0 = 330;
    for (let i = 0; i < SEASONS.length; i += 1) {
      const x = chipX0 + i * (chipW + 6);
      const current = i === state.season;
      context.fillStyle = current ? SEASONS[i].color : '#efe6cf';
      roundRect(x, 14, chipW, 26, 13);
      context.fill();
      if (current) {
        context.strokeStyle = '#fff';
        context.lineWidth = 2;
        context.stroke();
      }
      plain(SEASONS[i].name, x + chipW / 2, 32, 14, current ? '#fff' : PALETTE.muted, 'center');
    }
    const day = Math.min(7, 1 + Math.floor(state.seasonTime / (SEASON_LEN / 7)));
    plain(state.over ? 'Year complete' : `Day ${day} of 7`, chipX0 + 2 * (chipW + 6) + chipW / 2, 58, 13, PALETTE.muted, 'center');
    // Season progress bar.
    context.fillStyle = '#e3d7b8';
    context.fillRect(chipX0, 62, 4 * chipW + 3 * 6, 5);
    context.fillStyle = season.color;
    context.fillRect(chipX0, 62, (4 * chipW + 3 * 6) * (state.seasonTime / SEASON_LEN), 5);
    // Weather.
    const wx = 780;
    plain(state.weather === 'rain' ? (state.season === 3 ? 'Snow' : 'Rain') : state.weather === 'cloudy' ? 'Cloudy' : 'Sunny', wx, 32, 16, PALETTE.text, 'left');
    plain(state.weather === 'rain' ? 'soil soaked' : state.weather === 'cloudy' ? 'mild day' : 'soil dries fast', wx, 54, 12, PALETTE.muted, 'left');
    // Coins, score, combo.
    context.fillStyle = PALETTE.gold;
    context.beginPath();
    context.arc(920, 30, 11, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#8a6d00';
    context.font = 'bold 13px ' + FONT;
    context.textAlign = 'center';
    context.fillText('C', 920, 34);
    text(coinsLabel(state.coins), 938, 36, 20, PALETTE.text, 'left');
    text(scoreLabel(state.score), 1080, 36, 20, PALETTE.text, 'left');
    if (state.combo >= 2) {
      text(`Combo x${(1 + 0.25 * (state.combo - 1)).toFixed(2).replace(/\.?0+$/, '')}`, 1080, 60, 15, '#d94f3d', 'left');
    }
  }

  function drawMiniCrop(crop, x, y, s) {
    context.fillStyle = crop.leaf;
    context.beginPath();
    context.ellipse(x - 5 * s, y, 6 * s, 3 * s, -0.4, 0, Math.PI * 2);
    context.ellipse(x + 5 * s, y, 6 * s, 3 * s, 0.4, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = crop.fruit;
    context.beginPath();
    context.arc(x, y - 4 * s, 6 * s, 0, Math.PI * 2);
    context.fill();
  }

  function drawToolbar(state, tool) {
    context.fillStyle = PALETTE.topbar;
    context.fillRect(0, TOOLBAR.y, FIELD.width, TOOLBAR.height);
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(0, TOOLBAR.y, FIELD.width, 2);
    // Seed packets.
    for (let i = 0; i < CROPS.length; i += 1) {
      const crop = CROPS[i];
      const r = packetRect(i);
      const selected = tool === 'seed' + i;
      context.fillStyle = selected ? '#fff3c4' : '#fff';
      roundRect(r.x, r.y, r.w, r.h, 8);
      context.fill();
      context.strokeStyle = selected ? PALETTE.gold : PALETTE.panelEdge;
      context.lineWidth = selected ? 3 : 1.5;
      context.stroke();
      drawMiniCrop(crop, r.x + r.w / 2, r.y + 15, 1);
      plain(crop.name, r.x + r.w / 2, r.y + 34, 12, PALETTE.text, 'center');
      plain(`x${state.seeds[i]}  ·  buy 3: ${crop.cost * 3}c`, r.x + r.w / 2, r.y + 53, 11, state.seeds[i] > 0 ? PALETTE.muted : PALETTE.danger, 'center');
      plain(String(i + 1), r.x + r.w - 8, r.y + 14, 11, PALETTE.muted, 'right');
    }
    // Tool buttons.
    for (let i = 0; i < TOOL_BUTTONS.length; i += 1) {
      const btn = TOOL_BUTTONS[i];
      const r = toolRect(i);
      const selected = tool === btn.id;
      context.fillStyle = selected ? '#dcefff' : '#fff';
      roundRect(r.x, r.y, r.w, r.h, 8);
      context.fill();
      context.strokeStyle = selected ? PALETTE.water : PALETTE.panelEdge;
      context.lineWidth = selected ? 3 : 1.5;
      context.stroke();
      if (btn.id === 'water') {
        context.fillStyle = PALETTE.water;
        roundRect(r.x + 14, r.y + 18, 26, 18, 4);
        context.fill();
        context.beginPath();
        context.moveTo(r.x + 40, r.y + 24);
        context.lineTo(r.x + 54, r.y + 30);
        context.lineTo(r.x + 40, r.y + 34);
        context.closePath();
        context.fill();
        context.fillStyle = PALETTE.water;
        for (let d = 0; d < 3; d += 1) {
          context.beginPath();
          context.arc(r.x + 52 + d * 4, r.y + 42 + d * 3, 2, 0, Math.PI * 2);
          context.fill();
        }
      } else if (btn.id === 'hand') {
        context.fillStyle = '#e8a06a';
        context.beginPath();
        context.arc(r.x + 26, r.y + 30, 11, 0, Math.PI * 2);
        context.fill();
        context.fillRect(r.x + 16, r.y + 30, 20, 12);
      } else {
        context.strokeStyle = '#8a5a33';
        context.lineWidth = 5;
        context.beginPath();
        context.moveTo(r.x + 18, r.y + 46);
        context.lineTo(r.x + 38, r.y + 20);
        context.stroke();
        context.fillStyle = '#9aa5ad';
        context.beginPath();
        context.moveTo(r.x + 38, r.y + 14);
        context.lineTo(r.x + 50, r.y + 26);
        context.lineTo(r.x + 42, r.y + 34);
        context.lineTo(r.x + 32, r.y + 24);
        context.closePath();
        context.fill();
      }
      plain(btn.label, r.x + r.w / 2, r.y + 56, 13, PALETTE.text, 'center');
      plain(btn.key, r.x + r.w - 8, r.y + 16, 11, PALETTE.muted, 'right');
    }
    // Harvest basket.
    const bx = 1000;
    plain('Basket', bx, TOOLBAR.y + 28, 14, PALETTE.muted, 'left');
    let hx = bx;
    let any = false;
    for (let i = 0; i < CROPS.length; i += 1) {
      if (state.harvest[i] === 0) continue;
      any = true;
      context.fillStyle = CROPS[i].fruit;
      context.beginPath();
      context.arc(hx + 6, TOOLBAR.y + 50, 6, 0, Math.PI * 2);
      context.fill();
      plain(`x${state.harvest[i]}`, hx + 16, TOOLBAR.y + 55, 14, PALETTE.text, 'left');
      hx += 52;
    }
    if (!any) plain('nothing yet — pick ripe crops!', bx, TOOLBAR.y + 55, 13, PALETTE.muted, 'left');
  }

  function drawCursorTool(tool, mouse) {
    if (!mouse.inside) return;
    const x = mouse.x;
    const y = mouse.y;
    context.save();
    context.translate(x, y);
    if (tool === 'water') {
      context.fillStyle = '#4aa8dd';
      roundRect(-16, -8, 30, 18, 5);
      context.fill();
      context.beginPath();
      context.moveTo(14, -2);
      context.lineTo(30, 6);
      context.lineTo(14, 8);
      context.closePath();
      context.fill();
      context.fillStyle = 'rgba(74,168,221,0.8)';
      for (let d = 0; d < 3; d += 1) {
        context.beginPath();
        context.arc(28 + d * 3, 12 + d * 4, 2.5, 0, Math.PI * 2);
        context.fill();
      }
      context.strokeStyle = '#2f7fb0';
      context.lineWidth = 3;
      context.beginPath();
      context.arc(-16, 2, 8, Math.PI * 0.5, Math.PI * 1.5);
      context.stroke();
    } else if (tool === 'hand') {
      context.fillStyle = '#e8a06a';
      context.beginPath();
      context.arc(0, 0, 11, 0, Math.PI * 2);
      context.fill();
      context.fillRect(-2, 0, 16, 12);
    } else if (tool === 'shovel') {
      context.strokeStyle = '#8a5a33';
      context.lineWidth = 5;
      context.beginPath();
      context.moveTo(-14, 14);
      context.lineTo(8, -10);
      context.stroke();
      context.fillStyle = '#9aa5ad';
      context.beginPath();
      context.moveTo(8, -16);
      context.lineTo(20, -4);
      context.lineTo(12, 4);
      context.lineTo(2, -6);
      context.closePath();
      context.fill();
    } else if (tool.startsWith('seed')) {
      const crop = CROPS[Number.parseInt(tool.slice(4), 10)];
      context.fillStyle = '#fff';
      roundRect(-14, -12, 28, 22, 3);
      context.fill();
      context.strokeStyle = crop.fruit;
      context.lineWidth = 2;
      context.stroke();
      drawMiniCrop(crop, 0, 2, 0.9);
    }
    context.restore();
  }

  function drawParticles(particles) {
    for (const p of particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      context.globalAlpha = alpha;
      text(p.text, p.x, p.y, 20, p.color, 'center');
      context.globalAlpha = 1;
    }
  }

  function drawPanel(title, lines, prompt, best) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(40, 30, 15, 0.45)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    roundRect(x, y, PANEL.width, height, 16);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.stroke();
    text(title, FIELD.width / 2, y + 72, 44, PALETTE.text, 'center');
    for (let i = 0; i < lines.length; i += 1) {
      plain(lines[i], FIELD.width / 2, y + PANEL.top + i * PANEL.line, 20, PALETTE.muted, 'center');
    }
    if (best !== null && best !== undefined) {
      text(bestLabel(best), FIELD.width / 2, y + height - 66, 20, PALETTE.text, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 34, 22, '#c47f17', 'center');
  }

  function grade(score) {
    if (score >= 4000) return 'S';
    if (score >= 2500) return 'A';
    if (score >= 1500) return 'B';
    return 'C';
  }

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, view) {
    const time = state.time;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.skyTop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawSky(state, time);
    for (let i = 0; i < state.plots.length; i += 1) drawPlot(state.plots[i], i, time);
    drawWeather(state, time);
    drawTopBar(state);
    drawToolbar(state, view.tool);
    drawParticles(view.particles);
    if (screen === SCREEN_TITLE) {
      drawPanel('SUNPETAL GARDEN', [
        'Plant seeds, water them, chase off weeds and aphids.',
        'Pick crops when they glow ripe — fast picks chain a combo.',
        'Four seasons, one year: Spring, Summer, Autumn, Winter.',
        'Rain soaks the soil for free. Summer dries it fast.',
        'Click a seed packet, then a bed. W waters, H harvests, X shovels.',
      ], 'Press Space or click to start', view.best);
      return;
    }
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The garden waits for you.'], 'Press P to resume', null);
      return;
    }
    if (screen === SCREEN_OVER) {
      const s = state.stats;
      drawPanel('Harvest complete!', [
        `Grade ${grade(state.score)} — ${finalLabel(state.score)}`,
        `${s.harvested} crops picked · ${s.earned} coins earned · best combo x${state.bestCombo}`,
        `${s.planted} seeds planted · ${s.watered} waterings · ${s.cleared} weeds & pests cleared`,
      ], 'Press R or click to play again', view.best);
      return;
    }
    drawCursorTool(view.tool, view.mouse);
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}

// Plot hit-test shared with main.js (kept here so geometry lives in one place).
export function hitPlot(x, y) {
  for (let i = 0; i < GARDEN.cols * GARDEN.rows; i += 1) {
    if (inside(x, y, plotRect(i))) return i;
  }
  return -1;
}
export function hitPacket(x, y) {
  for (let i = 0; i < CROPS.length; i += 1) {
    if (inside(x, y, packetRect(i))) return i;
  }
  return -1;
}
export function hitTool(x, y) {
  for (let i = 0; i < TOOL_BUTTONS.length; i += 1) {
    if (inside(x, y, toolRect(i))) return TOOL_BUTTONS[i].id;
  }
  return null;
}
