// Tumble Yard — spawn tools. One job: turn a tool + pointer position into world
// changes: spawn bodies, place planks by drag, connect springs/ropes, plant bombs,
// move the goal flag, erase, and grab/throw live bodies.

import { WORLD } from './config.js';
import { createBody, addBody, removeBody, createSpring, createRope, bodyAt, explode } from './physics.js';
import { addExplosion, addDust } from './render.js';
import { playSpawn, playExplosion } from './audio.js';

export function createToolState() {
  return {
    active: 'ball',
    plankStart: null, // {x, y} where a plank drag began
    springFirst: null, // {body, x, y} first click of a spring/rope
    pendingTool: null, // 'spring' | 'rope' while waiting for the second click
    grabBody: null,
    grabOffset: { x: 0, y: 0 },
    grabTarget: { x: 0, y: 0 },
    mouse: { x: 0, y: 0, down: false },
  };
}

/** Spawn one body for a tool at (x, y). Returns the body or null. */
export function spawnForTool(world, tool, x, y) {
  let body = null;
  if (tool === 'ball') body = createBody({ shape: 'circle', x, y, r: 24, material: 'rubber' });
  else if (tool === 'steel') body = createBody({ shape: 'circle', x, y, r: 26, material: 'steel' });
  else if (tool === 'box') body = createBody({ shape: 'box', x, y, w: 46, h: 46, material: 'wood' });
  else if (tool === 'wheel') body = createBody({ shape: 'circle', x, y, r: 26, material: 'wheel' });
  if (body !== null) {
    addBody(world, body);
    playSpawn();
  }
  return body;
}

/** A plank from a drag: length from the drag, angle from its direction. */
export function spawnPlank(world, x0, y0, x1, y1) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.max(60, Math.min(320, Math.hypot(dx, dy)));
  const angle = Math.atan2(dy, dx);
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const body = createBody({ shape: 'box', x: cx, y: cy, w: len, h: 14, angle, material: 'wood' });
  addBody(world, body);
  playSpawn();
  return body;
}

/** Plant a bomb: it fuses, then blows. Returns the bomb record. */
export function plantBomb(world, effects, x, y) {
  const bomb = { x, y, fuse: 0.9, radius: 220, power: 900 };
  world.bombs.push(bomb);
  playSpawn();
  return bomb;
}

/** Tick bombs: count fuses down, explode the spent ones. */
export function tickBombs(world, effects, dt, onBlast) {
  for (let i = world.bombs.length - 1; i >= 0; i--) {
    const bomb = world.bombs[i];
    bomb.fuse -= dt;
    if (bomb.fuse <= 0) {
      world.bombs.splice(i, 1);
      const hit = explode(world, bomb.x, bomb.y, bomb.radius, bomb.power);
      addExplosion(effects, bomb.x, bomb.y);
      playExplosion();
      if (onBlast) onBlast(hit.length);
    }
  }
}

/** First click of a spring/rope: remember the body and anchor. Second click: connect. */
export function connectClick(state, world, kind, x, y) {
  const body = bodyAt(world, x, y);
  if (!body) {
    state.springFirst = null;
    state.pendingTool = null;
    return null;
  }
  if (state.springFirst === null || state.pendingTool !== kind) {
    state.springFirst = { body, x: x - body.x, y: y - body.y };
    state.pendingTool = kind;
    return 'first';
  }
  const first = state.springFirst;
  if (first.body === body) {
    state.springFirst = null;
    state.pendingTool = null;
    return null;
  }
  const ax = first.x;
  const ay = first.y;
  const bx = x - body.x;
  const by = y - body.y;
  if (kind === 'spring') world.springs.push(createSpring(first.body, body, ax, ay, bx, by));
  else world.ropes.push(createRope(first.body, body, ax, ay, bx, by));
  state.springFirst = null;
  state.pendingTool = null;
  playSpawn();
  return 'connected';
}

/** Grab a body with the hand tool; returns the body or null. */
export function grabStart(state, world, x, y) {
  const body = bodyAt(world, x, y);
  if (!body) return null;
  state.grabBody = body;
  state.grabOffset = { x: body.x - x, y: body.y - y };
  state.grabTarget = { x, y };
  body.sleeping = false;
  return body;
}

/** Drag the grabbed body toward the cursor; release throws it. */
export function grabMove(state, x, y) {
  if (!state.grabBody) return;
  state.grabTarget = { x, y };
}

export function grabRelease(state) {
  const body = state.grabBody;
  state.grabBody = null;
  return body;
}

/** Apply the grab as a strong spring toward the cursor (called each physics step). */
export function applyGrab(state, dt) {
  const body = state.grabBody;
  if (!body || body.dead) {
    state.grabBody = null;
    return;
  }
  const tx = state.grabTarget.x + state.grabOffset.x;
  const ty = state.grabTarget.y + state.grabOffset.y;
  const dx = tx - body.x;
  const dy = ty - body.y;
  const k = 60;
  body.vx += dx * k * dt;
  body.vy += dy * k * dt;
  body.vx *= 0.86;
  body.vy *= 0.86;
  body.angVel *= 0.8;
}

/** Erase the body under the cursor. */
export function eraseAt(world, effects, x, y) {
  const body = bodyAt(world, x, y);
  if (!body) return null;
  addDust(effects, body.x, body.y, 8, '#95a5a6');
  removeBody(world, body);
  return body;
}

/** Move the goal ring to (x, y), clamped inside the yard. */
export function moveGoal(goal, x, y) {
  goal.x = Math.max(60, Math.min(1220, x));
  goal.y = Math.max(120, Math.min(WORLD.groundTop - 60, y));
  playSpawn();
}
