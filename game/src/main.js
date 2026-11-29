// Tumble Yard — boot and game loop. One job: wire the toolbar and HUD to the
// world, run the loop, handle tools, and keep the score and challenges live.

import { CANVAS_WIDTH, CANVAS_HEIGHT, TOOLS, WORLD, CHALLENGES } from './config.js';
import { createWorld, advance, createBody, addBody, removeBody } from './physics.js';
import {
  buildStaticWorld,
  buildStarterScene,
  buildCollapseScene,
  buildVehicleScene,
  buildBombScene,
  buildGoalScene,
} from './world.js';
import { createEffects, drawScene, addDust, addGlassBurst } from './render.js';
import { createChallenges, checkChallenges, currentBanner, challengeList } from './challenges.js';
import {
  createToolState,
  spawnForTool,
  spawnPlank,
  plantBomb,
  tickBombs,
  connectClick,
  grabStart,
  grabMove,
  grabRelease,
  applyGrab,
  eraseAt,
  moveGoal,
} from './tools.js';
import { bindInput } from './input.js';
import { unlockAudio, playImpact, playShatter, playComplete, setMuted, isMuted } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CANVAS_WIDTH;
canvas.height = CANVAS_HEIGHT;

const world = createWorld();
const effects = createEffects();
const challenges = createChallenges();
const tools = createToolState();
const goal = { x: WORLD.goal.x, y: WORLD.goal.y, r: WORLD.goal.r };

let paused = false;
let timeScale = 1;
let slowMo = false;
let score = 0;
let blastBonus = 0;
let lastTime = performance.now();

// ---- scene presets (?scene=starter|collapse|vehicle|bomb|goal|empty) ----
const params = new URLSearchParams(location.search);
const scene = params.get('scene') ?? 'starter';

function resetWorld() {
  world.bodies.length = 0;
  world.springs.length = 0;
  world.ropes.length = 0;
  world.bombs.length = 0;
  world.time = 0;
  effects.particles.length = 0;
  effects.shake = 0;
  effects.flash = 0;
  challenges.done = { stack: false, goal: false, bridge: false };
  challenges.score = 0;
  challenges.bannerQueue.length = 0;
  score = 0;
  blastBonus = 0;
  goal.x = WORLD.goal.x;
  goal.y = WORLD.goal.y;
  buildStaticWorld(world);
}

function buildScene(name) {
  resetWorld();
  if (name === 'empty') return;
  if (name === 'collapse') buildCollapseScene(world);
  else if (name === 'vehicle') buildVehicleScene(world);
  else if (name === 'bomb') {
    const at = buildBombScene(world);
    plantBomb(world, effects, at.x, at.y);
  } else if (name === 'goal') buildGoalScene(world);
  else buildStarterScene(world);
}

buildScene(scene);

// ---- HUD ----
const scoreEl = document.getElementById('score');
const countEl = document.getElementById('count');
const toolEl = document.getElementById('tool-name');
const challengeEl = document.getElementById('challenges');
const bannerEl = document.getElementById('banner');
const pauseEl = document.getElementById('pause-overlay');
const toolbarEl = document.getElementById('toolbar');

function renderToolbar() {
  toolbarEl.innerHTML = '';
  for (const t of TOOLS) {
    const btn = document.createElement('button');
    btn.className = 'tool' + (tools.active === t.id ? ' active' : '');
    btn.dataset.tool = t.id;
    btn.title = `${t.name} — ${t.hint}`;
    btn.innerHTML = `<span class="tool-key">${t.key}</span><span class="tool-name">${t.name}</span>`;
    btn.addEventListener('click', () => selectTool(t.id));
    toolbarEl.appendChild(btn);
  }
}

function selectTool(id) {
  tools.active = id;
  tools.springFirst = null;
  tools.pendingTool = null;
  tools.plankStart = null;
  const t = TOOLS.find((x) => x.id === id);
  toolEl.textContent = t ? `${t.name} — ${t.hint}` : id;
  renderToolbar();
}

function renderChallenges() {
  challengeEl.innerHTML = '';
  for (const c of challengeList(challenges)) {
    const li = document.createElement('li');
    li.className = c.done ? 'done' : '';
    li.title = c.hint;
    li.textContent = `${c.done ? '✓' : '○'} ${c.title} (+${c.points})`;
    challengeEl.appendChild(li);
  }
}

function updateHud() {
  scoreEl.textContent = String(challenges.score + blastBonus);
  const live = world.bodies.filter((b) => !b.isStatic).length;
  countEl.textContent = String(live);
  renderChallenges();
  const banner = currentBanner(challenges);
  if (banner) {
    bannerEl.style.display = 'block';
    bannerEl.querySelector('.banner-title').textContent = banner.title;
    bannerEl.querySelector('.banner-text').textContent = banner.text;
  } else {
    bannerEl.style.display = 'none';
  }
  pauseEl.style.display = paused ? 'flex' : 'none';
}

// ---- world controls ----
function bindControls() {
  const gravitySlider = document.getElementById('gravity');
  const gravityVal = document.getElementById('gravity-val');
  gravitySlider.addEventListener('input', () => {
    world.gravityScale = Number(gravitySlider.value);
    gravityVal.textContent = `${world.gravityScale.toFixed(1)}x`;
  });
  const windSlider = document.getElementById('wind');
  const windVal = document.getElementById('wind-val');
  windSlider.addEventListener('input', () => {
    world.wind = Number(windSlider.value);
    windVal.textContent = windSlider.value > 0 ? `→ ${windSlider.value}` : windSlider.value < 0 ? `← ${-windSlider.value}` : '0';
  });
  document.getElementById('pause-btn').addEventListener('click', togglePause);
  document.getElementById('slowmo-btn').addEventListener('click', () => {
    slowMo = !slowMo;
    document.getElementById('slowmo-btn').classList.toggle('active', slowMo);
  });
  document.getElementById('clear-btn').addEventListener('click', clearDynamic);
  document.getElementById('reset-btn').addEventListener('click', () => buildScene(scene));
  document.getElementById('scene-select').addEventListener('change', (ev) => {
    buildScene(ev.target.value);
  });
  document.getElementById('mute-btn').addEventListener('click', toggleMute);
  document.getElementById('scene-select').value = scene === 'starter' || scene === 'empty' ? scene : 'starter';
}

function togglePause() {
  paused = !paused;
  document.getElementById('pause-btn').textContent = paused ? '▶ Resume' : '⏸ Pause';
  document.getElementById('pause-btn').classList.toggle('active', paused);
  updateHud();
}

function toggleMute() {
  setMuted(!isMuted());
  document.getElementById('mute-btn').textContent = isMuted() ? '🔇 Muted' : '🔊 Sound';
}

function clearDynamic() {
  for (let i = world.bodies.length - 1; i >= 0; i--) {
    const b = world.bodies[i];
    if (!b.isStatic) removeBody(world, b);
  }
  world.springs.length = 0;
  world.ropes.length = 0;
  world.bombs.length = 0;
  effects.particles.length = 0;
}

// ---- pointer handling ----
bindInput(canvas, {
  onDown(pos, button) {
    unlockAudio();
    if (pos === null) return;
    tools.mouse = { x: pos.x, y: pos.y, down: true };
    if (button === 2) {
      eraseAt(world, effects, pos.x, pos.y);
      return;
    }
    const tool = tools.active;
    if (tool === 'plank') {
      tools.plankStart = { x: pos.x, y: pos.y };
    } else if (tool === 'spring' || tool === 'rope') {
      connectClick(tools, world, tool, pos.x, pos.y);
    } else if (tool === 'bomb') {
      plantBomb(world, effects, pos.x, pos.y);
    } else if (tool === 'flag') {
      moveGoal(goal, pos.x, pos.y);
    } else if (tool === 'eraser') {
      eraseAt(world, effects, pos.x, pos.y);
    } else if (tool === 'grab') {
      grabStart(tools, world, pos.x, pos.y);
    } else {
      spawnForTool(world, tool, pos.x, pos.y);
    }
  },
  onMove(pos) {
    if (pos === null) return;
    tools.mouse = { x: pos.x, y: pos.y, down: tools.mouse.down };
    if (tools.grabBody) grabMove(tools, pos.x, pos.y);
    if (tools.active === 'eraser' && tools.mouse.down) eraseAt(world, effects, pos.x, pos.y);
  },
  onUp(pos, button) {
    tools.mouse.down = false;
    if (tools.plankStart && pos !== null) {
      spawnPlank(world, tools.plankStart.x, tools.plankStart.y, pos.x, pos.y);
      tools.plankStart = null;
    }
    if (tools.grabBody) grabRelease(tools);
  },
  onTool(id) {
    selectTool(id);
  },
  onPause() {
    togglePause();
  },
  onReset() {
    buildScene(scene);
  },
  onClear() {
    clearDynamic();
  },
  onMute() {
    toggleMute();
  },
});

// ---- main loop ----
function frame(now) {
  const rawDt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  const dt = rawDt * (slowMo ? 0.25 : 1) * timeScale;
  if (!paused) {
    applyGrab(tools, dt);
    advance(world, dt);
    tickBombs(world, effects, dt, (hitCount) => {
      blastBonus += hitCount * 5;
    });
    // Impact sounds + dust from this step's contacts.
    for (const impact of world.impacts) {
      playImpact(impact.impulse);
      if (impact.impulse > 140) addDust(effects, impact.x, impact.y, 3);
    }
    for (const glass of world.shatters) {
      playShatter();
      addGlassBurst(effects, glass.x, glass.y);
      // Shatter into shards: small glass boxes that fall away.
      for (let i = 0; i < 5; i++) {
        const shard = createBody({
          shape: 'box',
          x: glass.x + (Math.random() - 0.5) * 30,
          y: glass.y + (Math.random() - 0.5) * 20,
          w: 12 + Math.random() * 10,
          h: 8 + Math.random() * 6,
          angle: Math.random() * Math.PI,
          material: 'glass',
          vx: (Math.random() - 0.5) * 260,
          vy: -Math.random() * 160 - 40,
          life: 4,
        });
        addBody(world, shard);
      }
      removeBody(world, glass);
    }
    if (checkChallenges(challenges, world, goal)) playComplete();
  }
  drawScene(ctx, world, effects, goal, paused ? 0 : dt);
  updateHud();
  requestAnimationFrame(frame);
}

renderToolbar();
selectTool('ball');
bindControls();
updateHud();
document.getElementById('howto').textContent =
  'Click a tool, build something, then break it — drag planks to angle them, grab bodies to throw them.';
requestAnimationFrame(frame);

// Debug hook for the screenshot script: the game's own code, driving real play.
window.__tumble = {
  world,
  goal,
  challenges,
  pause() {
    if (!paused) togglePause();
  },
  resume() {
    if (paused) togglePause();
  },
  isPaused: () => paused,
  bodyCount: () => world.bodies.length,
  banner: () => currentBanner(challenges),
};
