// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. Everything is drawn with canvas shapes — no images, no network.
import { CROPS, FIELD, FONT, GRID, PALETTE, PANEL, SEASON_DAYS, SEASONS, SHOP_TOOLS, TOOLS, WEATHER } from './config.js';
import { cropById, sellPrice, stageOf } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_SHOP = 'shop';
export const SCREEN_SEASON = 'season';
export const SCREEN_VICTORY = 'victory';
export const SCREEN_OVER = 'over';
export const SCREEN_PAUSED = 'paused';

/** Bed rectangle for tile index. */
export function tileRect(index) {
  const col = index % GRID.cols;
  const row = Math.floor(index / GRID.cols);
  return {
    x: GRID.x + col * (GRID.tileW + GRID.gap),
    y: GRID.y + row * (GRID.tileH + GRID.gap),
    w: GRID.tileW,
    h: GRID.tileH,
  };
}

/** Which bed (if any) a logical point is over. */
export function tileAtPoint(x, y) {
  for (let i = 0; i < GRID.cols * GRID.rows; i += 1) {
    const r = tileRect(i);
    if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) return i;
  }
  return -1;
}

// Shop rows are laid out in drawShop; their hit boxes are recorded here for clicks.
let shopRows = [];
export function shopHit(x, y) {
  for (const row of shopRows) {
    if (x >= row.x && x < row.x + row.w && y >= row.y && y < row.y + row.h) return row;
  }
  return null;
}

function lerpColor(a, b, t) {
  const pa = [parseInt(a.slice(1, 3), 16), parseInt(a.slice(3, 5), 16), parseInt(a.slice(5, 7), 16)];
  const pb = [parseInt(b.slice(1, 3), 16), parseInt(b.slice(3, 5), 16), parseInt(b.slice(5, 7), 16)];
  const c = pa.map((v, i) => Math.round(v + (pb[i] - v) * t));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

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

  /** Window (client) coordinates to logical playfield coordinates. */
  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * FIELD.width,
      y: ((clientY - rect.top) / rect.height) * FIELD.height,
    };
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, bold) {
    const key = `${size}${bold ? 'b' : ''}`;
    if (!fonts.has(key)) fonts.set(key, `${bold ? '700 ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function circle(x, y, r, color) {
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, r, 0, Math.PI * 2);
    context.fill();
  }

  function leaf(x, y, r, color, angle) {
    context.save();
    context.translate(x, y);
    context.rotate(angle);
    context.fillStyle = color;
    context.beginPath();
    context.ellipse(0, 0, r, r * 0.45, 0, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawStar(x, y, r, color) {
    context.fillStyle = color;
    context.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const rad = i % 2 === 0 ? r : r * 0.45;
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const px = x + Math.cos(a) * rad;
      const py = y + Math.sin(a) * rad;
      if (i === 0) context.moveTo(px, py);
      else context.lineTo(px, py);
    }
    context.closePath();
    context.fill();
  }

  function drawCrop(tile, rect) {
    const crop = cropById(tile.crop);
    const cx = rect.x + rect.w / 2;
    const cy = rect.y + rect.h / 2 + 8;
    const stage = stageOf(tile);
    if (stage === 0) {
      // Seeds in the soil: three small dots.
      circle(cx - 18, cy + 12, 3, '#e8dcc0');
      circle(cx, cy + 16, 3, '#e8dcc0');
      circle(cx + 18, cy + 12, 3, '#e8dcc0');
      return;
    }
    if (stage === 1) {
      // Sprout: two fresh leaves.
      leaf(cx - 8, cy + 6, 12, crop.leaf, -0.6);
      leaf(cx + 8, cy + 6, 12, crop.leaf, 0.6);
      context.strokeStyle = '#3f7d33';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(cx, cy + 18);
      context.lineTo(cx, cy + 2);
      context.stroke();
      return;
    }
    // Bush.
    circle(cx - 16, cy, 16, crop.leaf);
    circle(cx + 16, cy, 16, crop.leaf);
    circle(cx, cy - 12, 18, crop.leaf);
    circle(cx - 8, cy + 8, 14, crop.leaf);
    circle(cx + 10, cy + 8, 14, crop.leaf);
    if (stage < 3) return;
    // Ripe fruit, drawn per crop shape.
    if (crop.shape === 'round') {
      circle(cx - 14, cy - 4, 9, crop.fruit);
      circle(cx + 14, cy - 2, 9, crop.fruit);
      circle(cx, cy + 10, 9, crop.fruit);
    } else if (crop.shape === 'root') {
      context.fillStyle = crop.fruit;
      context.beginPath();
      context.moveTo(cx - 14, cy + 2);
      context.lineTo(cx + 14, cy + 2);
      context.lineTo(cx, cy + 26);
      context.closePath();
      context.fill();
      leaf(cx - 10, cy - 12, 12, crop.leaf, -0.7);
      leaf(cx + 10, cy - 12, 12, crop.leaf, 0.7);
    } else if (crop.shape === 'leaf') {
      leaf(cx - 12, cy - 4, 16, crop.fruit, -0.5);
      leaf(cx + 12, cy - 4, 16, crop.fruit, 0.5);
      leaf(cx, cy + 8, 15, '#b7ec7a', 0);
    } else if (crop.shape === 'star') {
      drawStar(cx - 14, cy - 2, 9, crop.fruit);
      drawStar(cx + 14, cy - 4, 9, crop.fruit);
      drawStar(cx, cy + 10, 9, crop.fruit);
    } else if (crop.shape === 'pepper') {
      context.fillStyle = crop.fruit;
      context.beginPath();
      context.ellipse(cx - 14, cy + 4, 7, 13, 0.3, 0, Math.PI * 2);
      context.fill();
      context.beginPath();
      context.ellipse(cx + 14, cy + 4, 7, 13, -0.3, 0, Math.PI * 2);
      context.fill();
    } else if (crop.shape === 'melon') {
      context.fillStyle = crop.fruit;
      context.beginPath();
      context.ellipse(cx, cy + 4, 22, 15, 0, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#65a30d';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(cx, cy - 10);
      context.lineTo(cx, cy + 18);
      context.stroke();
    }
  }

  function drawGardener(state) {
    const rect = tileRect(state.gardenerTile);
    const cx = rect.x + rect.w / 2;
    const baseY = rect.y + rect.h - 6;
    // Shadow.
    context.fillStyle = 'rgba(0,0,0,0.25)';
    context.beginPath();
    context.ellipse(cx, baseY, 26, 7, 0, 0, Math.PI * 2);
    context.fill();
    // Body: green apron, arms, head with straw hat, watering can in hand.
    context.fillStyle = '#3f6b34';
    context.fillRect(cx - 11, baseY - 34, 22, 30);
    context.fillStyle = '#e8b98a';
    circle(cx, baseY - 42, 11, '#e8b98a');
    context.fillStyle = '#d9a441';
    context.beginPath();
    context.ellipse(cx, baseY - 48, 20, 6, 0, 0, Math.PI * 2);
    context.fill();
    context.fillRect(cx - 11, baseY - 58, 22, 10);
    // Watering can (held to the right when watering).
    const canX = cx + 18;
    const canY = baseY - 26;
    context.fillStyle = '#7a8a99';
    context.fillRect(canX, canY, 20, 14);
    context.beginPath();
    context.moveTo(canX + 20, canY + 4);
    context.lineTo(canX + 32, canY + 12);
    context.lineTo(canX + 32, canY + 16);
    context.lineTo(canX + 20, canY + 10);
    context.closePath();
    context.fill();
    // Water droplets while watering.
    if (state.waterFx) {
      const fxRect = tileRect(state.waterFx.tile);
      const fx = 1 - state.waterFx.t / 0.7;
      for (let i = 0; i < 9; i += 1) {
        const dx = fxRect.x + 18 + ((i * 31) % 104);
        const dy = fxRect.y + 14 + fx * 76 + (i % 3) * 9;
        circle(dx, dy, 4.5, PALETTE.water);
        circle(dx + 3, dy + 3, 2, '#bfe6ff');
      }
    }
    if (state.ladybugFx) {
      const fxRect = tileRect(state.ladybugFx.tile);
      const fx = 1 - state.ladybugFx.t / 0.9;
      for (let i = 0; i < 3; i += 1) {
        const lx = fxRect.x + 40 + i * 30 + Math.sin(fx * 9 + i * 2) * 6;
        const ly = fxRect.y + 30 + i * 12;
        circle(lx, ly, 6, '#d42a2a');
        circle(lx - 2, ly - 2, 1.5, '#111');
        circle(lx + 2, ly - 2, 1.5, '#111');
      }
    }
  }

  function drawField(state) {
    const season = SEASONS[state.seasonIndex];
    // Sky, sun, hills.
    context.fillStyle = season.sky;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    circle(1120, 66, 34, season.sun);
    context.fillStyle = 'rgba(255,255,255,0.85)';
    context.beginPath();
    context.ellipse(300, 52, 70, 18, 0, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.ellipse(640, 38, 55, 14, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = season.hill;
    context.beginPath();
    context.moveTo(0, 96);
    context.quadraticCurveTo(320, 52, 640, 92);
    context.quadraticCurveTo(960, 128, 1280, 84);
    context.lineTo(1280, 108);
    context.lineTo(0, 108);
    context.closePath();
    context.fill();
    // Fence.
    context.fillStyle = '#7a5230';
    for (let x = 20; x < 940; x += 46) context.fillRect(x, 84, 6, 22);
    context.fillRect(16, 92, 920, 4);
    // Grass strip the beds sit on.
    context.fillStyle = '#69a24e';
    context.fillRect(0, 100, 936, 600);
    // Beds.
    for (let i = 0; i < state.tiles.length; i += 1) {
      const tile = state.tiles[i];
      const r = tileRect(i);
      const wet = tile.moisture / 100;
      context.fillStyle = lerpColor(PALETTE.soilDry, PALETTE.soilWet, wet);
      context.fillRect(r.x, r.y, r.w, r.h);
      context.strokeStyle = PALETTE.soilLine;
      context.lineWidth = 2;
      context.strokeRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);
      // Furrows.
      context.strokeStyle = 'rgba(0,0,0,0.18)';
      context.lineWidth = 2;
      for (let f = 1; f <= 3; f += 1) {
        const fy = r.y + (r.h / 4) * f;
        context.beginPath();
        context.moveTo(r.x + 8, fy);
        context.lineTo(r.x + r.w - 8, fy);
        context.stroke();
      }
      if (tile.crop) drawCrop(tile, r);
      if (tile.aphid) {
        circle(r.x + r.w - 18, r.y + 16, 3, '#1a1a1a');
        circle(r.x + r.w - 28, r.y + 24, 3, '#1a1a1a');
        circle(r.x + r.w - 12, r.y + 28, 3, '#1a1a1a');
        text('!', r.x + r.w - 22, r.y + 52, 26, '#ffdf3d', 'center', true);
      }
      if (tile.crop && stageOf(tile) === 3) {
        // Ripe glow: a gold rim so ripe beds shout "harvest me".
        context.strokeStyle = PALETTE.gold;
        context.lineWidth = 4;
        context.strokeRect(r.x + 3, r.y + 3, r.w - 6, r.h - 6);
      }
      if (tile.moisture >= 70) {
        circle(r.x + 14, r.y + r.h - 12, 4, PALETTE.water);
        circle(r.x + 24, r.y + r.h - 12, 4, PALETTE.water);
      }
    }
    drawGardener(state);
    // Weather overlays.
    if (state.weather === 'rain') {
      context.strokeStyle = 'rgba(180,210,255,0.7)';
      context.lineWidth = 2;
      for (let i = 0; i < 40; i += 1) {
        const rx = (i * 97) % 940;
        const ry = ((i * 53 + state.elapsed * 260) % 600);
        context.beginPath();
        context.moveTo(rx, 100 + ry);
        context.lineTo(rx - 8, 100 + ry + 18);
        context.stroke();
      }
    }
    if (state.weather === 'frost') {
      context.fillStyle = 'rgba(223,233,245,0.35)';
      context.fillRect(0, 100, 936, 600);
      context.fillStyle = '#ffffff';
      for (let i = 0; i < 24; i += 1) {
        const sx = (i * 113) % 940;
        const sy = 110 + ((i * 71 + state.elapsed * 30) % 560);
        circle(sx, sy, 2.5, '#ffffff');
      }
    }
    if (state.weather === 'drought') {
      context.fillStyle = 'rgba(255,159,28,0.10)';
      context.fillRect(0, 100, 936, 600);
    }
  }

  function drawTopBar(state) {
    const season = SEASONS[state.seasonIndex];
    // A dark band keeps the title readable against sky, clouds and hills.
    context.fillStyle = 'rgba(20,35,16,0.55)';
    context.fillRect(0, 0, 936, 100);
    text('VERDANT VALE', 28, 52, 34, '#f4f1de', 'left', true);
    text(`${season.name}  ·  Day ${state.day} of ${SEASON_DAYS}`, 28, 84, 20, '#e8e0c0', 'left');
    text(WEATHER[state.weather].label, 880, 52, 22, '#f4f1de', 'right');
    text('click a bed to plant · water · harvest', 880, 84, 16, '#c9d6b8', 'right');
  }

  function drawPanel(state) {
    const p = PANEL;
    context.fillStyle = PALETTE.panel;
    context.fillRect(p.x, p.y, p.w, p.h);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(p.x + 1, p.y + 1, p.w - 2, p.h - 2);
    const x = p.x + 18;
    let y = p.y + 34;
    // Coins.
    circle(x + 10, y - 6, 11, PALETTE.gold);
    text('C', x + 10, y + 2, 15, '#7a5b00', 'center', true);
    text(`${state.coins} coins`, x + 30, y + 2, 24, PALETTE.gold, 'left', true);
    y += 30;
    // Calendar strip: 7 day boxes, current day lit.
    text('SEASON CALENDAR', x, y, 13, PALETTE.muted, 'left', true);
    y += 10;
    for (let d = 1; d <= SEASON_DAYS; d += 1) {
      const bx = x + (d - 1) * 41;
      context.fillStyle = d === state.day ? PALETTE.gold : d < state.day ? '#3a5a33' : '#2c4226';
      context.fillRect(bx, y, 36, 26);
      text(String(d), bx + 18, y + 19, 15, d === state.day ? '#3a2c00' : PALETTE.text, 'center', true);
    }
    y += 44;
    // Quota progress.
    const season = SEASONS[state.seasonIndex];
    text(`QUOTA  ${state.seasonEarned} / ${season.quota} coins`, x, y, 15, PALETTE.text, 'left', true);
    y += 8;
    context.fillStyle = '#16240f';
    context.fillRect(x, y, p.w - 36, 14);
    context.fillStyle = state.seasonEarned >= season.quota ? PALETTE.good : PALETTE.gold;
    context.fillRect(x, y, (p.w - 36) * Math.min(1, state.seasonEarned / season.quota), 14);
    y += 34;
    // Seed pouch.
    text('SEED POUCH  (keys 1–6)', x, y, 13, PALETTE.muted, 'left', true);
    y += 20;
    CROPS.forEach((crop, i) => {
      const sel = state.selectedSeed === crop.id;
      if (sel) {
        context.fillStyle = '#3a5a33';
        context.fillRect(x - 6, y - 15, p.w - 24, 20);
      }
      text(`${i + 1}  ${crop.name}`, x, y, 15, sel ? '#ffffff' : PALETTE.text, 'left', sel);
      text(`×${state.seeds[crop.id] ?? 0}   ${crop.seed}c`, x + p.w - 36, y, 15, PALETTE.muted, 'right');
      y += 21;
    });
    y += 8;
    // Harvest basket.
    text('HARVEST BASKET  (S to sell)', x, y, 13, PALETTE.muted, 'left', true);
    y += 20;
    let basketCount = 0;
    CROPS.forEach((crop) => {
      const n = state.harvest[crop.id];
      basketCount += n;
      text(crop.name, x, y, 15, PALETTE.text, 'left');
      text(`×${n}  ·  ${sellPrice(crop, state.seasonIndex)}c each`, x + p.w - 36, y, 15, n > 0 ? PALETTE.gold : PALETTE.muted, 'right');
      y += 21;
    });
    if (basketCount === 0) {
      text('Empty — harvest ripe crops!', x, y, 13, PALETTE.muted, 'left');
      y += 21;
    }
    y += 8;
    // Tool belt.
    text('TOOL BELT', x, y, 13, PALETTE.muted, 'left', true);
    y += 20;
    for (const tool of TOOLS) {
      const sel = state.selectedTool === tool.id;
      if (sel) {
        context.fillStyle = '#3a5a33';
        context.fillRect(x - 6, y - 15, p.w - 24, 20);
      }
      let extra = '';
      if (tool.id === 'can' && state.tools.can2) extra = ' · Copper';
      if (tool.id === 'compost') extra = ` · ×${state.tools.compost}`;
      if (tool.id === 'ladybug') extra = ' · endless';
      text(`${tool.key}  ${tool.label}${extra}`, x, y, 15, sel ? '#ffffff' : PALETTE.text, 'left', sel);
      y += 21;
    }
    y += 6;
    text(state.tools.sprinkler ? 'Sprinkler: ON (auto-waters)' : 'Sprinkler: not owned', x, y, 13, PALETTE.muted, 'left');
    y += 18;
    text(state.tools.scarecrow ? 'Scarecrow: guarding the beds' : 'Scarecrow: not owned', x, y, 13, PALETTE.muted, 'left');
  }

  function drawBottomBar(state) {
    context.fillStyle = '#22331f';
    context.fillRect(0, 596, 936, 124);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(0, 596);
    context.lineTo(936, 596);
    context.stroke();
    text(state.message, 28, 632, 18, PALETTE.text, 'left');
    text('1–6 seeds · 7 watering can · 8 ladybugs · 9 compost · 0 hand', 28, 664, 16, PALETTE.muted, 'left');
    text('S sell basket · Space end day · B shop · P pause', 28, 692, 16, PALETTE.muted, 'left');
    // End Day button (clickable; main.js maps it).
    context.fillStyle = PALETTE.gold;
    context.fillRect(760, 616, 150, 48);
    text('END DAY ⏾', 835, 647, 20, '#3a2c00', 'center', true);
  }

  function drawOverlayPanel(title, lines, prompt) {
    context.fillStyle = 'rgba(10,18,8,0.72)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    const w = 680;
    const h = 130 + lines.length * 32 + 64;
    const x = (FIELD.width - w) / 2;
    const y = (FIELD.height - h) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, w, h);
    context.strokeStyle = PALETTE.gold;
    context.lineWidth = 3;
    context.strokeRect(x + 2, y + 2, w - 4, h - 4);
    text(title, FIELD.width / 2, y + 66, 40, PALETTE.text, 'center', true);
    lines.forEach((line, i) => {
      text(line, FIELD.width / 2, y + 116 + i * 32, 20, PALETTE.muted, 'center');
    });
    text(prompt, FIELD.width / 2, y + h - 26, 22, PALETTE.gold, 'center', true);
  }

  function drawShop(state) {
    drawField(state);
    drawTopBar(state);
    drawPanel(state);
    context.fillStyle = 'rgba(10,18,8,0.72)';
    context.fillRect(0, 0, 936, FIELD.height);
    const x = 48;
    const w = 840;
    const y = 60;
    const h = 640;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, w, h);
    context.strokeStyle = PALETTE.gold;
    context.lineWidth = 3;
    context.strokeRect(x + 2, y + 2, w - 4, h - 4);
    text('SEED & TOOL MARKET', x + 36, y + 52, 32, PALETTE.text, 'left', true);
    text(`Your coins: ${state.coins}c   ·   click a row (or press 1–6) to buy`, x + 36, y + 82, 18, PALETTE.gold, 'left');
    shopRows = [];
    let ry = y + 118;
    text('SEEDS', x + 36, ry, 16, PALETTE.muted, 'left', true);
    ry += 28;
    CROPS.forEach((crop, i) => {
      context.fillStyle = '#2c4226';
      context.fillRect(x + 36, ry - 20, w - 72, 34);
      text(`${i + 1}. ${crop.name}`, x + 52, ry + 4, 19, PALETTE.text, 'left', true);
      text(`grows ${crop.days}d · sells ${sellPrice(crop, state.seasonIndex)}c${crop.affinity.includes(SEASONS[state.seasonIndex].id) ? ' ★ in season' : ''}`, x + 340, ry + 4, 16, PALETTE.muted, 'left');
      text(`${crop.seed}c  ·  owned ×${state.seeds[crop.id] ?? 0}`, x + w - 52, ry + 4, 19, PALETTE.gold, 'right', true);
      shopRows.push({ kind: 'seed', id: crop.id, x: x + 36, y: ry - 20, w: w - 72, h: 34 });
      ry += 38;
    });
    ry += 10;
    text('TOOLS', x + 36, ry, 16, PALETTE.muted, 'left', true);
    ry += 28;
    for (const tool of SHOP_TOOLS) {
      const owned = tool.id === 'compost' ? state.tools.compost > 0 : state.tools[tool.id];
      context.fillStyle = '#2c4226';
      context.fillRect(x + 36, ry - 20, w - 72, 34);
      text(tool.name, x + 52, ry + 4, 19, PALETTE.text, 'left', true);
      text(tool.desc, x + 340, ry + 4, 15, PALETTE.muted, 'left');
      text(owned && tool.id !== 'compost' ? 'OWNED' : `${tool.price}c`, x + w - 52, ry + 4, 19, owned && tool.id !== 'compost' ? PALETTE.good : PALETTE.gold, 'right', true);
      shopRows.push({ kind: 'tool', id: tool.id, x: x + 36, y: ry - 20, w: w - 72, h: 34 });
      ry += 38;
    }
    text('Press B or click END DAY to close the market and play on.', x + 36, y + h - 24, 18, PALETTE.gold, 'left');
  }

  function drawSeason(state) {
    drawField(state);
    drawTopBar(state);
    drawPanel(state);
    const d = state.seasonDone;
    const next = d.last ? null : SEASONS[state.seasonIndex];
    const lines = [
      `Harvest value earned: ${d.earned} coins  (quota ${d.quota})`,
      `Crops harvested this season: ${d.harvested}`,
      `Total coins earned so far: ${state.totalEarned}  ·  total crops: ${state.totalHarvested}`,
      d.met ? (d.last ? 'Every season is done — Verdant Vale blooms all year!' : `Next up: ${next.name} — new market prices, new weather.`) : 'The quota was missed. The vale goes quiet…',
    ];
    drawOverlayPanel(
      d.met ? `${d.season} Complete!` : `${d.season} — Quota Missed`,
      lines,
      d.met && !d.last ? 'Press Space or click to open the market' : 'Press Space or click to play again',
    );
  }

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    if (screen === SCREEN_TITLE) {
      drawField(state);
      drawTopBar(state);
      drawPanel(state);
      drawOverlayPanel('VERDANT VALE', [
        'Four seasons. Six original crops. One little garden to keep alive.',
        'Plant seeds, water the soil, chase the aphids away,',
        'sell at the market and meet each season’s harvest quota.',
        best > 0 ? `Best harvest so far: ${best} coins.` : 'Your first garden awaits — make it bloom.',
      ], 'Press Space or click to start');
      return;
    }
    if (screen === SCREEN_SHOP) {
      drawShop(state);
      return;
    }
    if (screen === SCREEN_SEASON) {
      drawSeason(state);
      return;
    }
    if (screen === SCREEN_VICTORY) {
      drawField(state);
      drawTopBar(state);
      drawPanel(state);
      drawOverlayPanel('A YEAR IN VERDANT VALE', [
        `All four seasons harvested — ${state.totalHarvested} crops, ${state.totalEarned} coins earned.`,
        'Springbloom, Sunspire Summer, Amberfall Autumn, Frostvale Winter:',
        'every quota met, every bed in bloom.',
      ], 'Press Space or click to play again');
      return;
    }
    if (screen === SCREEN_OVER) {
      drawField(state);
      drawTopBar(state);
      drawPanel(state);
      const d = state.seasonDone;
      drawOverlayPanel('THE GARDEN RESTS', [
        d ? `${d.season}: ${d.earned} of ${d.quota} coins — the quota was missed.` : 'The season ended early.',
        `Total harvest: ${state.totalHarvested} crops, ${state.totalEarned} coins.`,
      ], 'Press Space or click to try again');
      return;
    }
    // Play (and paused).
    drawField(state);
    drawTopBar(state);
    drawPanel(state);
    drawBottomBar(state);
    if (screen === SCREEN_PAUSED) {
      drawOverlayPanel('Paused', ['The garden will wait for you.'], 'Press P to resume');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toLogical };
}
