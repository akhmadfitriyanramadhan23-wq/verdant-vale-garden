// Verdant Vale — tuning, crops, seasons, shop and palette in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Garden grid: 4 rows x 6 beds, the hero of the screen. */
export const GRID = { cols: 6, rows: 4, x: 28, y: 108, tileW: 140, tileH: 112, gap: 8 };
/** The side HUD panel: ~25% of the screen, dense with named inventories and the calendar. */
export const PANEL = { x: 952, y: 16, w: 312, h: 688 };

export const SEASON_DAYS = 7;

/** Six original crops. days = watered days to ripen; water = moisture a day of growth needs. */
export const CROPS = [
  { id: 'lettuce', name: 'Cloud Lettuce', seed: 5, sell: 12, days: 1, water: 25, affinity: ['spring', 'summer', 'autumn', 'winter'], leaf: '#7ed957', fruit: '#d9f99d', shape: 'leaf' },
  { id: 'carrot', name: 'Golden Carrot', seed: 8, sell: 18, days: 2, water: 25, affinity: ['spring', 'autumn'], leaf: '#4d9e3f', fruit: '#f59e0b', shape: 'root' },
  { id: 'tomato', name: 'Ember Tomato', seed: 12, sell: 30, days: 3, water: 40, affinity: ['summer'], leaf: '#3f8f3a', fruit: '#e2483d', shape: 'round' },
  { id: 'starberry', name: 'Starberry', seed: 15, sell: 38, days: 3, water: 40, affinity: ['spring'], leaf: '#2f7d32', fruit: '#f472b6', shape: 'star' },
  { id: 'pepper', name: 'Fire Pepper', seed: 18, sell: 48, days: 4, water: 40, affinity: ['autumn', 'winter'], leaf: '#2e7d32', fruit: '#dc2626', shape: 'pepper' },
  { id: 'moonmelon', name: 'Moonmelon', seed: 20, sell: 55, days: 4, water: 55, affinity: ['summer'], leaf: '#3a7d44', fruit: '#a3e635', shape: 'melon' },
];

export const SEASONS = [
  { id: 'spring', name: 'Springbloom', quota: 120, sky: '#a8d8f0', hill: '#7fb069', sun: '#ffd93b', tint: null },
  { id: 'summer', name: 'Sunspire Summer', quota: 220, sky: '#8ec9ee', hill: '#5da24a', sun: '#ffcf3f', tint: null },
  { id: 'autumn', name: 'Amberfall Autumn', quota: 320, sky: '#e8b06a', hill: '#a86a2e', sun: '#ff9f1c', tint: null },
  { id: 'winter', name: 'Frostvale Winter', quota: 420, sky: '#cdd8e4', hill: '#e8eef4', sun: '#fff3c4', tint: '#dfe9f5' },
];

/** Weather per season: [kind, weight]. Rain waters the beds for free; drought dries them fast; frost stalls growth. */
export const WEATHER_TABLE = {
  spring: [['sun', 5], ['rain', 4], ['drought', 1], ['frost', 1]],
  summer: [['sun', 6], ['rain', 2], ['drought', 3], ['frost', 0]],
  autumn: [['sun', 4], ['rain', 3], ['drought', 2], ['frost', 2]],
  winter: [['sun', 3], ['rain', 1], ['drought', 1], ['frost', 5]],
};
export const WEATHER = {
  sun: { label: 'Sunny', moisture: -15, growth: 1 },
  rain: { label: 'Rainy', moisture: 40, growth: 1 },
  drought: { label: 'Drought', moisture: -30, growth: 1 },
  frost: { label: 'Frost', moisture: -5, growth: 0 },
};

export const SHOP_TOOLS = [
  { id: 'can2', name: 'Copper Watering Can', price: 40, desc: 'Waters deeper: +70 moisture per pour.' },
  { id: 'sprinkler', name: 'Brass Sprinkler', price: 90, desc: 'Waters every bed each morning, free.' },
  { id: 'scarecrow', name: 'Straw Scarecrow', price: 60, desc: 'Aphids visit half as often.' },
  { id: 'compost', name: 'Compost Sack', price: 15, desc: 'One use: a crop grows a full day at once.' },
];

export const TOOLS = [
  { id: 'hand', key: '0', label: 'Hand' },
  { id: 'can', key: '7', label: 'Watering Can' },
  { id: 'ladybug', key: '8', label: 'Ladybug Jar' },
  { id: 'compost', key: '9', label: 'Compost' },
];

export const START_COINS = 40;
export const START_SEEDS = { lettuce: 3, carrot: 3, tomato: 2, starberry: 0, pepper: 0, moonmelon: 0 };
export const PEST_CHANCE = 0.09;
export const PEST_CHANCE_SCARECROW = 0.045;

export const PALETTE = {
  backdrop: '#1d2b1a',
  soilDry: '#8a6a45',
  soilWet: '#5d4126',
  soilLine: '#6d5233',
  panel: '#22331f',
  panelEdge: '#4a6b3f',
  text: '#f4f1de',
  muted: '#b8c4a8',
  gold: '#f2c94c',
  water: '#4fc3f7',
  danger: '#e5534b',
  good: '#7ed957',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best harvest is kept between visits (this browser only). */
export const BEST_KEY = 'verdant-vale.best';
