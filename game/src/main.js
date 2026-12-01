// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (animations only — the garden grows at dusk), and the renderer paints what is
// there. The game moves between seven screens: title, play, shop, season-complete,
// victory, game over and paused.
//
// ?seed=N fixes the weather and pest rolls. ?shot=cover|shop|pests|winter (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, CROPS, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_HARVEST, EVENT_PEST, EVENT_PLANT, EVENT_SELL, EVENT_WATER } from './world.js';
import { ACTION_CONFIRM, ACTION_END_DAY, ACTION_PAUSE, ACTION_SELL, ACTION_SHOP, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_SEASON, SCREEN_SHOP, SCREEN_TITLE, SCREEN_VICTORY, shopHit, tileAtPoint } from './render.js';
import { stageShot } from './shots.js';
import { sounds } from './sound.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;
/** The End Day button's rectangle, matching the renderer. */
const END_DAY_BUTTON = { x: 760, y: 616, w: 150, h: 48 };

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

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
    // Storage can be off (private windows): the best harvest then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, renderer.toLogical);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing Verdant Vale. Plant seeds, water them, harvest at dusk.');
  }

  function endDay() {
    const events = world.endDay();
    sounds.dusk();
    if (events & EVENT_PEST) sounds.pest();
    if (world.state.victory) {
      screen = SCREEN_VICTORY;
      if (world.state.totalEarned > best) {
        best = world.state.totalEarned;
        saveBest(best);
      }
      announce('A full year harvested! Verdant Vale blooms all year.');
    } else if (world.state.over) {
      screen = SCREEN_OVER;
      announce('The quota was missed. The garden rests.');
    } else if (world.state.seasonDone) {
      screen = SCREEN_SEASON;
      announce(`${world.state.seasonDone.season} complete!`);
    } else {
      announce(`Day ${world.state.day} of the season.`);
    }
  }

  function handleClick(click) {
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_VICTORY) {
      startGame();
      return;
    }
    if (screen === SCREEN_SEASON) {
      if (world.state.over) { startGame(); return; }
      if (world.state.victory) { screen = SCREEN_VICTORY; return; }
      screen = SCREEN_SHOP;
      return;
    }
    if (screen === SCREEN_SHOP) {
      const row = shopHit(click.x, click.y);
      if (row) {
        const bought = row.kind === 'seed' ? world.buySeed(row.id) : world.buyTool(row.id);
        if (bought) sounds.buy();
      } else {
        world.nextSeason();
        screen = SCREEN_PLAY;
      }
      return;
    }
    if (screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      return;
    }
    // Play screen.
    if (click.x >= END_DAY_BUTTON.x && click.x < END_DAY_BUTTON.x + END_DAY_BUTTON.w
      && click.y >= END_DAY_BUTTON.y && click.y < END_DAY_BUTTON.y + END_DAY_BUTTON.h) {
      endDay();
      return;
    }
    const tile = tileAtPoint(click.x, click.y);
    if (tile < 0) return;
    const events = world.clickTile(tile);
    if (events & EVENT_PLANT) sounds.plant();
    if (events & EVENT_WATER) sounds.water();
    if (events & EVENT_HARVEST) sounds.harvest();
    if (events & EVENT_SELL) sounds.coin();
  }

  function handleActions() {
    const actions = input.takeActions();
    const seedKey = input.takeSeedKey();
    const toolKey = input.takeToolKey();
    const click = input.takeClick();

    if (click) {
      handleClick(click);
      return;
    }
    if (seedKey >= 0) {
      if (screen === SCREEN_SHOP) {
        if (world.buySeed(CROPS[seedKey].id)) sounds.buy();
      } else if (screen === SCREEN_PLAY) {
        world.state.selectedSeed = CROPS[seedKey].id;
        world.state.selectedTool = 'hand';
        world.state.message = `${CROPS[seedKey].name} seeds selected — click an empty bed to plant.`;
      }
      return;
    }
    if (toolKey) {
      if (screen === SCREEN_PLAY) {
        world.state.selectedTool = toolKey;
        world.state.message = `${toolKey === 'hand' ? 'Hand' : toolKey === 'can' ? 'Watering can' : toolKey === 'ladybug' ? 'Ladybug jar' : 'Compost'} selected — click a bed.`;
      }
      return;
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
      return;
    }
    if (actions & ACTION_SHOP) {
      if (screen === SCREEN_PLAY) {
        world.state.shopOpen = true;
        screen = SCREEN_SHOP;
      } else if (screen === SCREEN_SHOP) {
        world.nextSeason();
        screen = SCREEN_PLAY;
      }
      return;
    }
    if (actions & ACTION_SELL) {
      if (screen === SCREEN_PLAY) {
        if (world.sellAll() & EVENT_SELL) sounds.coin();
      }
      return;
    }
    if (actions & ACTION_END_DAY) {
      if (screen === SCREEN_PLAY) endDay();
      return;
    }
    if (actions & ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_VICTORY) startGame();
      else if (screen === SCREEN_SEASON) {
        if (world.state.over) startGame();
        else if (world.state.victory) screen = SCREEN_VICTORY;
        else screen = SCREEN_SHOP;
      } else if (screen === SCREEN_SHOP) {
        world.nextSeason();
        screen = SCREEN_PLAY;
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      } else if (screen === SCREEN_PLAY) {
        endDay();
      }
    }
  }

  function step() {
    world.step(STEP);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    while (accumulator >= STEP) {
      step();
      accumulator -= STEP;
    }
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting a day pass unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Verdant Vale. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
