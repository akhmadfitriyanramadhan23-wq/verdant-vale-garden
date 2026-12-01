// The screenshot scenes behind ?shot=cover|shop|pests|winter. Each one plays the real
// rules forward from a fresh world with a fixed seed, steered by a simple autopilot
// (harvest the ripe, sell the basket, plant the best seed the season still has time
// for, water the thirsty beds, send ladybugs after aphids), so every frame is what a
// short game really looks like and the same seed always gives the same frame.
import { CROPS, SEASON_DAYS } from './config.js';
import { cropById, sellPrice } from './world.js';
import { SCREEN_PLAY, SCREEN_SEASON, SCREEN_SHOP } from './render.js';

/** The autopilot's day: harvest, sell, clear aphids, plant, water, end the day. */
function autoDay(world) {
  const state = world.state;
  for (let i = 0; i < state.tiles.length; i += 1) {
    if (world.isRipe(state.tiles[i])) world.harvest(i);
  }
  world.sellAll();
  for (let i = 0; i < state.tiles.length; i += 1) {
    if (state.tiles[i].aphid) world.clearAphids(i);
  }
  const daysLeft = SEASON_DAYS - state.day + 1;
  for (let i = 0; i < state.tiles.length; i += 1) {
    const tile = state.tiles[i];
    if (tile.crop) continue;
    // Best seed the season still has time to ripen and the purse can afford.
    let best = null;
    for (const crop of CROPS) {
      if (crop.days > daysLeft) continue;
      if (state.coins < crop.seed && (state.seeds[crop.id] ?? 0) <= 0) continue;
      if (!best || sellPrice(crop, state.seasonIndex) > sellPrice(best, state.seasonIndex)) best = crop;
    }
    if (!best) continue;
    if ((state.seeds[best.id] ?? 0) <= 0) {
      if (!world.buySeed(best.id)) continue;
    }
    state.selectedSeed = best.id;
    world.plant(i);
  }
  for (let i = 0; i < state.tiles.length; i += 1) {
    const tile = state.tiles[i];
    if (tile.crop && tile.moisture < 70) world.water(i);
  }
  state.selectedTool = 'hand';
  return world.endDay();
}

/** Play whole seasons with the autopilot until `seasonIndex` is reached (or the game ends). */
function autoSeasons(world, targetSeasonIndex) {
  let guard = 0;
  while (world.state.seasonIndex < targetSeasonIndex && !world.state.over && !world.state.victory && guard < 40) {
    autoDay(world);
    guard += 1;
    // Step through the market between seasons — except on the final season change,
    // where the season-complete screen itself is the shot.
    if (world.state.shopOpen && world.state.seasonIndex < targetSeasonIndex) world.nextSeason();
  }
}

/** Mid-action late Spring: mixed growth stages, the can mid-water, coins and calendar up. */
function stageCover(world) {
  for (let day = 0; day < 4; day += 1) autoDay(world);
  // One last pour so the droplets are in the air when the frame is taken.
  world.state.selectedTool = 'can';
  let watered = -1;
  for (let i = 0; i < world.state.tiles.length; i += 1) {
    if (world.state.tiles[i].crop && world.state.tiles[i].growth > 0) { watered = i; break; }
  }
  if (watered >= 0) world.water(watered);
  world.state.message = 'Day 5 of Springbloom — the beds are half-grown, half ready to pick!';
  return { screen: SCREEN_PLAY, best: 0 };
}

/** The market between seasons, shelves full of priced seeds and tools. */
function stageShop(world) {
  autoSeasons(world, 1);
  world.state.message = 'The Springbloom market is open — stock up for Sunspire Summer!';
  return { screen: SCREEN_SHOP, best: 0 };
}

/** An aphid outbreak on ripe beds, ladybugs already at work. */
function stagePests(world) {
  for (let day = 0; day < 3; day += 1) autoDay(world);
  const state = world.state;
  let struck = 0;
  for (let i = 0; i < state.tiles.length && struck < 5; i += 1) {
    const tile = state.tiles[i];
    if (tile.crop) {
      tile.aphid = true;
      struck += 1;
    }
  }
  state.selectedTool = 'ladybug';
  for (let i = 0; i < state.tiles.length; i += 1) {
    if (state.tiles[i].aphid) { world.clearAphids(i); break; }
  }
  state.message = 'Aphids on the ripe beds! Ladybugs to the rescue — click an infested bed.';
  return { screen: SCREEN_PLAY, best: 0 };
}

/** The season-complete screen after Amberfall Autumn: quota met, Frostvale Winter next. */
function stageWinter(world) {
  autoSeasons(world, 3);
  return { screen: SCREEN_SEASON, best: world.state.totalEarned };
}

/**
 * Set `world` to the named scene (cover, shop, pests or winter; any other name is cover)
 * and return the screen to draw over it and the best harvest to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'shop') return stageShop(world);
  if (name === 'pests') return stagePests(world);
  if (name === 'winter') return stageWinter(world);
  return stageCover(world);
}
