// Verdant Vale — the game's rules and state, with no drawing and no browser in it:
// beds with soil moisture, crops growing through stages, weather, aphids, the seed
// market and four named seasons with harvest quotas. step() advances one fixed step
// (animations only); endDay() is where the garden actually grows. Everything random
// comes from the seeded RNG passed in, so the same seed replays the same garden.
import {
  CROPS, GRID, PEST_CHANCE, PEST_CHANCE_SCARECROW, SEASON_DAYS, SEASONS,
  SHOP_TOOLS, START_COINS, START_SEEDS, WEATHER, WEATHER_TABLE,
} from './config.js';

export const EVENT_PLANT = 1;
export const EVENT_WATER = 2;
export const EVENT_HARVEST = 4;
export const EVENT_SELL = 8;
export const EVENT_PEST = 16;
export const EVENT_SEASON_END = 32;
export const EVENT_GAME_OVER = 64;
export const EVENT_VICTORY = 128;

export function cropById(id) {
  return CROPS.find((c) => c.id === id);
}
export function seasonByIndex(i) {
  return SEASONS[i];
}
/** What one crop sells for this season: 1.5x in its favoured season. */
export function sellPrice(crop, seasonIndex) {
  const season = SEASONS[seasonIndex];
  return crop.affinity.includes(season.id) ? Math.round(crop.sell * 1.5) : crop.sell;
}

/** Growth stage 0..3: seed, sprout, bush, ripe. */
export function stageOf(tile) {
  if (!tile.crop) return -1;
  const crop = cropById(tile.crop);
  if (tile.growth >= crop.days) return 3;
  return Math.min(2, Math.floor((tile.growth / crop.days) * 3));
}

export function isRipe(tile) {
  return tile.crop !== null && stageOf(tile) === 3;
}

function pickWeather(random, seasonId) {
  const table = WEATHER_TABLE[seasonId];
  let total = 0;
  for (const [, w] of table) total += w;
  let roll = random() * total;
  for (const [kind, w] of table) {
    roll -= w;
    if (roll <= 0) return kind;
  }
  return 'sun';
}

function tileAt(state, index) {
  return state.tiles[index];
}

export function createWorld(random) {
  const tiles = [];
  for (let i = 0; i < GRID.cols * GRID.rows; i += 1) {
    tiles.push({ crop: null, growth: 0, moisture: 45, aphid: false, ripeDays: 0 });
  }
  const state = {
    tiles,
    seasonIndex: 0,
    day: 1,
    coins: START_COINS,
    seeds: { ...START_SEEDS },
    harvest: {},
    tools: { can2: false, sprinkler: false, scarecrow: false, compost: 0 },
    selectedTool: 'hand',
    selectedSeed: 'lettuce',
    weather: 'sun',
    seasonEarned: 0,
    totalEarned: 0,
    totalHarvested: 0,
    seasonHarvested: 0,
    message: 'Welcome to Verdant Vale! Plant seeds, water them, harvest at dusk.',
    gardenerTile: 7,
    waterFx: null,
    ladybugFx: null,
    shopOpen: false,
    seasonDone: null,
    over: false,
    victory: false,
    elapsed: 0,
  };
  for (const c of CROPS) state.harvest[c.id] = 0;

  function reset() {
    for (const t of tiles) {
      t.crop = null; t.growth = 0; t.moisture = 45; t.aphid = false; t.ripeDays = 0;
    }
    state.seasonIndex = 0;
    state.day = 1;
    state.coins = START_COINS;
    state.seeds = { ...START_SEEDS };
    for (const c of CROPS) state.harvest[c.id] = 0;
    state.tools = { can2: false, sprinkler: false, scarecrow: false, compost: 0 };
    state.selectedTool = 'hand';
    state.selectedSeed = 'lettuce';
    state.weather = pickWeather(random, SEASONS[0].id);
    state.seasonEarned = 0;
    state.totalEarned = 0;
    state.totalHarvested = 0;
    state.seasonHarvested = 0;
    state.message = 'Welcome to Verdant Vale! Plant seeds, water them, harvest at dusk.';
    state.gardenerTile = 7;
    state.waterFx = null;
    state.ladybugFx = null;
    state.shopOpen = false;
    state.seasonDone = null;
    state.over = false;
    state.victory = false;
    state.elapsed = 0;
  }

  // Growth stages live at module level (stageOf / isRipe) so the renderer can use them too.

  function plant(tileIndex) {
    const tile = tileAt(state, tileIndex);
    if (tile.crop) { state.message = 'That bed is already planted.'; return 0; }
    const seed = state.selectedSeed;
    if ((state.seeds[seed] ?? 0) <= 0) {
      state.message = `No ${cropById(seed).name} seeds left — buy more at the shop (B).`;
      return 0;
    }
    state.seeds[seed] -= 1;
    tile.crop = seed;
    tile.growth = 0;
    tile.aphid = false;
    tile.ripeDays = 0;
    state.gardenerTile = tileIndex;
    state.message = `Planted ${cropById(seed).name}. Water it so it grows!`;
    return EVENT_PLANT;
  }

  function water(tileIndex) {
    const tile = tileAt(state, tileIndex);
    const amount = state.tools.can2 ? 70 : 50;
    tile.moisture = Math.min(100, tile.moisture + amount);
    state.gardenerTile = tileIndex;
    state.waterFx = { tile: tileIndex, t: 0.7 };
    state.message = tile.crop
      ? `Watered the ${cropById(tile.crop).name}. Soil is moist.`
      : 'Watered bare soil. Plant a seed here!';
    return EVENT_WATER;
  }

  function harvest(tileIndex) {
    const tile = tileAt(state, tileIndex);
    if (!tile.crop) { state.message = 'Nothing to harvest here.'; return 0; }
    if (!isRipe(tile)) {
      state.message = `The ${cropById(tile.crop).name} is not ripe yet — ${stageOf(tile) === 0 ? 'just a seed' : stageOf(tile) === 1 ? 'a sprout' : 'still a bush'}.`;
      return 0;
    }
    const crop = cropById(tile.crop);
    state.harvest[tile.crop] += 1;
    state.totalHarvested += 1;
    state.seasonHarvested += 1;
    tile.crop = null;
    tile.growth = 0;
    tile.ripeDays = 0;
    state.gardenerTile = tileIndex;
    state.message = `Harvested a ${crop.name}! Press S to sell your basket.`;
    return EVENT_HARVEST;
  }

  function clearAphids(tileIndex) {
    const tile = tileAt(state, tileIndex);
    if (!tile.aphid) { state.message = 'No aphids on this bed.'; return 0; }
    tile.aphid = false;
    state.gardenerTile = tileIndex;
    state.ladybugFx = { tile: tileIndex, t: 0.9 };
    state.message = 'Ladybugs ate the aphids! The crop can grow again.';
    return EVENT_HARVEST;
  }

  function applyCompost(tileIndex) {
    const tile = tileAt(state, tileIndex);
    if (state.tools.compost <= 0) { state.message = 'No compost left — buy a sack at the shop (B).'; return 0; }
    if (!tile.crop) { state.message = 'Compost needs a growing crop.'; return 0; }
    if (isRipe(tile)) { state.message = 'That crop is already ripe.'; return 0; }
    state.tools.compost -= 1;
    tile.growth = Math.min(cropById(tile.crop).days, tile.growth + 1);
    state.gardenerTile = tileIndex;
    state.message = 'Compost worked its magic — a full day of growth at once!';
    return EVENT_PLANT;
  }

  /** Click a bed: the selected tool decides what happens. */
  function clickTile(tileIndex) {
    if (tileIndex < 0 || tileIndex >= tiles.length) return 0;
    const tile = tileAt(state, tileIndex);
    const tool = state.selectedTool;
    if (tool === 'can') return water(tileIndex);
    if (tool === 'ladybug') return clearAphids(tileIndex);
    if (tool === 'compost') return applyCompost(tileIndex);
    // Hand (or a selected seed): ripe crops are harvested first, empty beds get planted.
    if (isRipe(tile)) return harvest(tileIndex);
    if (tile.aphid) return clearAphids(tileIndex);
    if (!tile.crop) return plant(tileIndex);
    state.message = `The ${cropById(tile.crop).name} is growing — water it (7) or wait for dusk.`;
    return 0;
  }

  function sellAll() {
    let gained = 0;
    let count = 0;
    for (const crop of CROPS) {
      const n = state.harvest[crop.id];
      if (n > 0) {
        gained += n * sellPrice(crop, state.seasonIndex);
        count += n;
        state.harvest[crop.id] = 0;
      }
    }
    if (count === 0) { state.message = 'Your basket is empty — harvest ripe crops first.'; return 0; }
    state.coins += gained;
    state.seasonEarned += gained;
    state.totalEarned += gained;
    state.message = `Sold ${count} crops for ${gained} coins at the ${SEASONS[state.seasonIndex].name} market!`;
    return EVENT_SELL;
  }

  function buySeed(cropId) {
    const crop = cropById(cropId);
    if (state.coins < crop.seed) { state.message = `Not enough coins for ${crop.name} seeds (${crop.seed}c).`; return false; }
    state.coins -= crop.seed;
    state.seeds[cropId] = (state.seeds[cropId] ?? 0) + 1;
    state.message = `Bought ${crop.name} seeds for ${crop.seed} coins.`;
    return true;
  }

  function buyTool(toolId) {
    const tool = SHOP_TOOLS.find((t) => t.id === toolId);
    if (!tool) return false;
    if (toolId === 'compost') {
      if (state.coins < tool.price) { state.message = 'Not enough coins for a Compost Sack.'; return false; }
      state.coins -= tool.price;
      state.tools.compost += 1;
      state.message = 'Bought a Compost Sack. Press 9, then click a growing crop.';
      return true;
    }
    if (state.tools[toolId]) { state.message = `You already own the ${tool.name}.`; return false; }
    if (state.coins < tool.price) { state.message = `Not enough coins for the ${tool.name} (${tool.price}c).`; return false; }
    state.coins -= tool.price;
    state.tools[toolId] = true;
    state.message = `Bought the ${tool.name}! ${tool.desc}`;
    return true;
  }

  /** End the day: weather dries or wets the soil, crops grow, aphids may arrive. */
  function endDay() {
    let events = 0;
    const w = WEATHER[state.weather];
    const pestChance = state.tools.scarecrow ? PEST_CHANCE_SCARECROW : PEST_CHANCE;
    for (const tile of tiles) {
      tile.moisture = Math.max(0, Math.min(100, tile.moisture + w.moisture));
      if (state.tools.sprinkler) tile.moisture = Math.max(tile.moisture, 60);
      if (tile.crop) {
        if (tile.aphid) {
          // Aphids eat the day: no growth.
        } else if (tile.moisture >= cropById(tile.crop).water && w.growth > 0) {
          tile.growth = Math.min(cropById(tile.crop).days, tile.growth + w.growth);
        }
        if (isRipe(tile)) tile.ripeDays += 1;
        if (!tile.aphid && random() < pestChance) {
          tile.aphid = true;
          events |= EVENT_PEST;
        }
      }
    }
    if (events & EVENT_PEST) state.message = 'Aphids! Ladybugs (8) can clear them before they eat the day.';
    state.day += 1;
    if (state.day > SEASON_DAYS) {
      const season = SEASONS[state.seasonIndex];
      const met = state.seasonEarned >= season.quota;
      state.seasonDone = {
        season: season.name,
        earned: state.seasonEarned,
        quota: season.quota,
        harvested: state.seasonHarvested,
        met,
        last: state.seasonIndex === SEASONS.length - 1,
      };
      state.seasonEarned = 0;
      state.seasonHarvested = 0;
      if (!met) {
        state.over = true;
        state.message = `The ${season.name} quota was ${season.quota} coins — you earned ${state.seasonDone.earned}. The vale goes quiet.`;
        return events | EVENT_SEASON_END | EVENT_GAME_OVER;
      }
      if (state.seasonDone.last) {
        state.victory = true;
        state.message = 'All four seasons harvested! Verdant Vale blooms all year.';
        return events | EVENT_SEASON_END | EVENT_VICTORY;
      }
      state.seasonIndex += 1;
      state.day = 1;
      state.shopOpen = true;
      state.weather = pickWeather(random, SEASONS[state.seasonIndex].id);
      state.message = `${season.name} complete! The ${SEASONS[state.seasonIndex].name} market is open — stock up.`;
      return events | EVENT_SEASON_END;
    }
    state.weather = pickWeather(random, SEASONS[state.seasonIndex].id);
    if (!(events & EVENT_PEST)) state.message = `Day ${state.day} of ${SEASONS[state.seasonIndex].name} — ${WEATHER[state.weather].label.toLowerCase()} today.`;
    return events;
  }

  function nextSeason() {
    state.seasonDone = null;
    state.shopOpen = false;
  }

  /** One fixed step: animations only — the garden grows at dusk (endDay). */
  function step(dt) {
    state.elapsed += dt;
    if (state.waterFx) {
      state.waterFx.t -= dt;
      if (state.waterFx.t <= 0) state.waterFx = null;
    }
    if (state.ladybugFx) {
      state.ladybugFx.t -= dt;
      if (state.ladybugFx.t <= 0) state.ladybugFx = null;
    }
  }

  reset();
  return {
    state, reset, step, stageOf, isRipe, clickTile, plant, water, harvest,
    clearAphids, applyCompost, sellAll, buySeed, buyTool, endDay, nextSeason,
    sellPrice: (cropId) => sellPrice(cropById(cropId), state.seasonIndex),
  };
}
