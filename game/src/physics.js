// Tumble Yard — custom 2D rigid-body engine. One job: bodies, collision, solver,
// springs, ropes, sleeping. No vendored engine: circles, rotating boxes, SAT for
// box-vs-box, impulse solving with a few iterations, positional correction.

import { MATERIALS, TIME_STEP, SOLVER_ITERATIONS, MAX_BODIES } from './config.js';

let nextId = 1;

/** Make a body. opts: shape, x, y, r (circle), w, h (box), material, angle, isStatic, life. */
export function createBody(opts) {
  const mat = MATERIALS[opts.material ?? 'wood'];
  const body = {
    id: nextId++,
    shape: opts.shape ?? 'box',
    x: opts.x ?? 0,
    y: opts.y ?? 0,
    vx: opts.vx ?? 0,
    vy: opts.vy ?? 0,
    angle: opts.angle ?? 0,
    angVel: opts.angVel ?? 0,
    r: opts.r ?? 0,
    w: opts.w ?? 0,
    h: opts.h ?? 0,
    material: opts.material ?? 'wood',
    friction: opts.friction ?? mat.friction,
    restitution: opts.restitution ?? mat.restitution,
    isStatic: !!opts.isStatic,
    sleeping: false,
    sleepTime: 0,
    life: opts.life ?? -1, // seconds left for debris/shards; -1 = forever
    label: opts.label ?? mat.label,
    trail: [],
    dead: false,
  };
  const area = body.shape === 'circle' ? Math.PI * body.r * body.r : body.w * body.h;
  const density = body.isStatic ? 0 : mat.density;
  body.mass = body.isStatic ? 0 : Math.max(0.01, (area / 1000) * density);
  body.invMass = body.isStatic ? 0 : 1 / body.mass;
  if (body.shape === 'circle') {
    body.inertia = body.isStatic ? 0 : 0.5 * body.mass * body.r * body.r;
  } else {
    body.inertia = body.isStatic ? 0 : (body.mass * (body.w * body.w + body.h * body.h)) / 12;
  }
  body.invInertia = body.inertia > 0 ? 1 / body.inertia : 0;
  return body;
}

/** A spring between two bodies at local anchor points (Hooke force + damping). */
export function createSpring(a, b, ax, ay, bx, by, stiffness = 220, damping = 6) {
  const dx = b.x + bx - (a.x + ax);
  const dy = b.y + by - (a.y + ay);
  return { a, b, ax, ay, bx, by, rest: Math.hypot(dx, dy), stiffness, damping, kind: 'spring' };
}

/** A rope between two bodies: a maximum-distance constraint. */
export function createRope(a, b, ax, ay, bx, by) {
  const dx = b.x + bx - (a.x + ax);
  const dy = b.y + by - (a.y + ay);
  return { a, b, ax, ay, bx, by, rest: Math.hypot(dx, dy), kind: 'rope' };
}

/** The world: bodies, constraints, gravity, wind, and the step function. */
export function createWorld() {
  return {
    bodies: [],
    springs: [],
    ropes: [],
    bombs: [],
    gravity: 1500,
    gravityScale: 1,
    wind: 0,
    time: 0,
    impacts: [], // {body, impulse} collected this step for sound/effects
    shatters: [], // glass bodies that broke this step
  };
}

export function addBody(world, body) {
  if (world.bodies.length >= MAX_BODIES) return null;
  world.bodies.push(body);
  return body;
}

export function removeBody(world, body) {
  body.dead = true;
  const i = world.bodies.indexOf(body);
  if (i >= 0) world.bodies.splice(i, 1);
  world.springs = world.springs.filter((s) => s.a !== body && s.b !== body);
  world.ropes = world.ropes.filter((s) => s.a !== body && s.b !== body);
}

function wake(body) {
  if (body.sleeping) {
    body.sleeping = false;
    body.sleepTime = 0;
  }
}

// ---- collision geometry ----

function boxCorners(b) {
  const c = Math.cos(b.angle);
  const s = Math.sin(b.angle);
  const hw = b.w / 2;
  const hh = b.h / 2;
  return [
    { x: b.x + (-hw * c - -hh * s), y: b.y + (-hw * s + -hh * c) },
    { x: b.x + (hw * c - -hh * s), y: b.y + (hw * s + -hh * c) },
    { x: b.x + (hw * c - hh * s), y: b.y + (hw * s + hh * c) },
    { x: b.x + (-hw * c - hh * s), y: b.y + (-hw * s + hh * c) },
  ];
}

function collideCircleCircle(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const pen = a.r + b.r - dist;
  if (pen <= 0) return null;
  const nx = dist > 0.0001 ? dx / dist : 1;
  const ny = dist > 0.0001 ? dy / dist : 0;
  return { nx, ny, pen, px: a.x + nx * a.r, py: a.y + ny * a.r };
}

function collideCircleBox(circle, box) {
  const c = Math.cos(-box.angle);
  const s = Math.sin(-box.angle);
  const lx = (circle.x - box.x) * c - (circle.y - box.y) * s;
  const ly = (circle.x - box.x) * s + (circle.y - box.y) * c;
  const hw = box.w / 2;
  const hh = box.h / 2;
  const cx = Math.max(-hw, Math.min(hw, lx));
  const cy = Math.max(-hh, Math.min(hh, ly));
  let dx = lx - cx;
  let dy = ly - cy;
  const d2 = dx * dx + dy * dy;
  if (d2 > circle.r * circle.r) return null;
  let nx;
  let ny;
  let pen;
  if (d2 > 0.0001) {
    const d = Math.sqrt(d2);
    nx = dx / d;
    ny = dy / d;
    pen = circle.r - d;
  } else {
    // Circle centre inside the box: push out along the smallest exit.
    const exits = [
      { nx: 1, ny: 0, pen: hw - lx },
      { nx: -1, ny: 0, pen: hw + lx },
      { nx: 0, ny: 1, pen: hh - ly },
      { nx: 0, ny: -1, pen: hh + ly },
    ];
    exits.sort((p, q) => p.pen - q.pen);
    const e = exits[0];
    nx = e.nx;
    ny = e.ny;
    pen = e.pen + circle.r;
  }
  // Rotate the normal back to world space and flip so it points from box to circle.
  const wc = Math.cos(box.angle);
  const ws = Math.sin(box.angle);
  let wnx = nx * wc - ny * ws;
  let wny = nx * ws + ny * wc;
  // The normal must point from the box toward the circle.
  const dot = (circle.x - box.x) * wnx + (circle.y - box.y) * wny;
  if (dot < 0) {
    wnx = -wnx;
    wny = -wny;
  }
  return { nx: wnx, ny: wny, pen, px: circle.x - wnx * circle.r, py: circle.y - wny * circle.r };
}

function projectCorners(corners, ax, ay) {
  let min = Infinity;
  let max = -Infinity;
  for (const p of corners) {
    const v = p.x * ax + p.y * ay;
    if (v < min) min = v;
    if (v > max) max = v;
  }
  return { min, max };
}

function collideBoxBox(a, b) {
  const ca = boxCorners(a);
  const cb = boxCorners(b);
  const axes = [];
  for (const ang of [a.angle, a.angle + Math.PI / 2, b.angle, b.angle + Math.PI / 2]) {
    axes.push({ x: Math.cos(ang), y: Math.sin(ang) });
  }
  let bestPen = Infinity;
  let bestAxis = null;
  for (const ax of axes) {
    const pa = projectCorners(ca, ax.x, ax.y);
    const pb = projectCorners(cb, ax.x, ax.y);
    const overlap = Math.min(pa.max, pb.max) - Math.max(pa.min, pb.min);
    if (overlap <= 0) return null;
    if (overlap < bestPen) {
      bestPen = overlap;
      bestAxis = ax;
    }
  }
  let nx = bestAxis.x;
  let ny = bestAxis.y;
  if ((b.x - a.x) * nx + (b.y - a.y) * ny < 0) {
    nx = -nx;
    ny = -ny;
  }
  // Contact point: midpoint of the deepest corner of b inside a.
  let px = (a.x + b.x) / 2;
  let py = (a.y + b.y) / 2;
  return { nx, ny, pen: bestPen, px, py };
}

function collide(a, b) {
  if (a.shape === 'circle' && b.shape === 'circle') return collideCircleCircle(a, b);
  if (a.shape === 'circle' && b.shape === 'box') {
    const c = collideCircleBox(a, b);
    return c === null ? null : { nx: -c.nx, ny: -c.ny, pen: c.pen, px: c.px, py: c.py };
  }
  if (a.shape === 'box' && b.shape === 'circle') return collideCircleBox(b, a);
  return collideBoxBox(a, b);
}

// ---- solver ----

function applyImpulse(body, jx, jy, px, py) {
  if (body.invMass === 0) return;
  body.vx += jx * body.invMass;
  body.vy += jy * body.invMass;
  const rx = px - body.x;
  const ry = py - body.y;
  body.angVel += body.invInertia * (rx * jy - ry * jx);
}

function velocityAt(body, px, py) {
  const rx = px - body.x;
  const ry = py - body.y;
  return { vx: body.vx - body.angVel * ry, vy: body.vy + body.angVel * rx };
}

function solveContact(a, b, c, world) {
  const va = velocityAt(a, c.px, c.py);
  const vb = velocityAt(b, c.px, c.py);
  const rvx = vb.vx - va.vx;
  const rvy = vb.vy - va.vy;
  const vn = rvx * c.nx + rvy * c.ny;
  const restitution = Math.min(a.restitution, b.restitution);
  const raX = c.px - a.x;
  const raY = c.py - a.y;
  const rbX = c.px - b.x;
  const rbY = c.py - b.y;
  const raCn = raX * c.ny - raY * c.nx;
  const rbCn = rbX * c.ny - rbY * c.nx;
  const massSum =
    a.invMass + b.invMass + a.invInertia * raCn * raCn + b.invInertia * rbCn * rbCn;
  if (massSum <= 0) return;
  if (vn < 0) {
    const j = (-(1 + restitution) * vn) / massSum;
    applyImpulse(a, -j * c.nx, -j * c.ny, c.px, c.py);
    applyImpulse(b, j * c.nx, j * c.ny, c.px, c.py);
    const impact = Math.abs(j);
    if (impact > 60) {
      world.impacts.push({ body: impact > 0 && !a.isStatic ? a : b, impulse: impact, x: c.px, y: c.py });
    }
    if (impact > 260) {
      for (const body of [a, b]) {
        if (body.material === 'glass' && !body.isStatic && !body.dead) world.shatters.push(body);
      }
    }
    wake(a);
    wake(b);
  }
  // Friction.
  const tx = -c.ny;
  const ty = c.nx;
  const vt = rvx * tx + rvy * ty;
  const mu = Math.sqrt(a.friction * b.friction);
  const raCt = raX * ty - raY * tx;
  const rbCt = rbX * ty - rbY * tx;
  const massT = a.invMass + b.invMass + a.invInertia * raCt * raCt + b.invInertia * rbCt * rbCt;
  if (massT > 0) {
    let jt = (-vt / massT) * 0.9;
    const maxFriction = Math.abs((-(1 + restitution) * vn) / massSum) * mu;
    jt = Math.max(-maxFriction, Math.min(maxFriction, jt));
    applyImpulse(a, -jt * tx, -jt * ty, c.px, c.py);
    applyImpulse(b, jt * tx, jt * ty, c.px, c.py);
  }
  // Positional correction (split impulse style: push apart, no velocity added).
  const percent = 0.6;
  const slop = 0.5;
  const correction = (Math.max(c.pen - slop, 0) / (a.invMass + b.invMass || 1)) * percent;
  if (a.invMass > 0) {
    a.x -= c.nx * correction * a.invMass;
    a.y -= c.ny * correction * a.invMass;
  }
  if (b.invMass > 0) {
    b.x += c.nx * correction * b.invMass;
    b.y += c.ny * correction * b.invMass;
  }
}

function stepSprings(world, dt) {
  for (const s of world.springs) {
    if (s.a.dead || s.b.dead) continue;
    const ax = s.a.x + s.ax * Math.cos(s.a.angle) - s.ay * Math.sin(s.a.angle);
    const ay = s.a.y + s.ax * Math.sin(s.a.angle) + s.ay * Math.cos(s.a.angle);
    const bx = s.b.x + s.bx * Math.cos(s.b.angle) - s.by * Math.sin(s.b.angle);
    const by = s.b.y + s.bx * Math.sin(s.b.angle) + s.by * Math.cos(s.b.angle);
    let dx = bx - ax;
    let dy = by - ay;
    const dist = Math.hypot(dx, dy) || 0.0001;
    dx /= dist;
    dy /= dist;
    const stretch = dist - s.rest;
    const va = velocityAt(s.a, ax, ay);
    const vb = velocityAt(s.b, bx, by);
    const rel = (vb.vx - va.vx) * dx + (vb.vy - va.vy) * dy;
    const f = -s.stiffness * stretch - s.damping * rel;
    applyImpulse(s.a, -f * dx * dt, -f * dy * dt, ax, ay);
    applyImpulse(s.b, f * dx * dt, f * dy * dt, bx, by);
    wake(s.a);
    wake(s.b);
  }
  for (const r of world.ropes) {
    if (r.a.dead || r.b.dead) continue;
    const ax = r.a.x + r.ax;
    const ay = r.a.y + r.ay;
    const bx = r.b.x + r.bx;
    const by = r.b.y + r.by;
    let dx = bx - ax;
    let dy = by - ay;
    const dist = Math.hypot(dx, dy) || 0.0001;
    if (dist <= r.rest) continue;
    dx /= dist;
    dy /= dist;
    const excess = dist - r.rest;
    const total = r.a.invMass + r.b.invMass || 1;
    const corr = excess * 0.5;
    if (r.a.invMass > 0) {
      r.a.x += dx * corr * (r.a.invMass / total) * 2 * 0.5;
      r.a.y += dy * corr * (r.a.invMass / total) * 2 * 0.5;
    }
    if (r.b.invMass > 0) {
      r.b.x -= dx * corr * (r.b.invMass / total) * 2 * 0.5;
      r.b.y -= dy * corr * (r.b.invMass / total) * 2 * 0.5;
    }
    wake(r.a);
    wake(r.b);
  }
}

/** Advance the world by dt seconds (called with the fixed substep). */
export function stepWorld(world, dt) {
  world.time += dt;
  world.impacts.length = 0;
  world.shatters.length = 0;
  const g = world.gravity * world.gravityScale;
  for (const b of world.bodies) {
    if (b.isStatic || b.sleeping || b.dead) continue;
    b.vy += g * dt;
    b.vx += world.wind * dt;
    b.vx *= 0.999;
    b.angVel *= 0.995;
  }
  stepSprings(world, dt);
  for (const b of world.bodies) {
    if (b.isStatic || b.sleeping || b.dead) continue;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.angle += b.angVel * dt;
    if (b.shape === 'circle' && Math.hypot(b.vx, b.vy) > 120) {
      b.trail.push({ x: b.x, y: b.y });
      if (b.trail.length > 14) b.trail.shift();
    } else if (b.trail.length > 0) {
      b.trail.shift();
    }
    if (b.life > 0) {
      b.life -= dt;
      if (b.life <= 0) b.dead = true;
    }
  }
  // Broadphase: naive pairs, fine for a few hundred bodies.
  const bodies = world.bodies;
  const contacts = [];
  for (let i = 0; i < bodies.length; i++) {
    const a = bodies[i];
    if (a.dead) continue;
    for (let j = i + 1; j < bodies.length; j++) {
      const b = bodies[j];
      if (b.dead) continue;
      if (a.isStatic && b.isStatic) continue;
      if (a.sleeping && b.sleeping) continue;
      // Cheap AABB reject.
      const ar = a.shape === 'circle' ? a.r : Math.max(a.w, a.h) * 0.75;
      const br = b.shape === 'circle' ? b.r : Math.max(b.w, b.h) * 0.75;
      if (Math.abs(a.x - b.x) > ar + br + 4 || Math.abs(a.y - b.y) > ar + br + 4) continue;
      const c = collide(a, b);
      if (c !== null) contacts.push([a, b, c]);
    }
  }
  for (let k = 0; k < SOLVER_ITERATIONS; k++) {
    for (const [a, b, c] of contacts) solveContact(a, b, c, world);
  }
  // Sleeping: slow bodies settle.
  for (const b of world.bodies) {
    if (b.isStatic || b.dead) continue;
    const speed = Math.hypot(b.vx, b.vy);
    if (speed < 12 && Math.abs(b.angVel) < 0.08) {
      b.sleepTime += dt;
      if (b.sleepTime > 0.6) {
        b.sleeping = true;
        b.vx = 0;
        b.vy = 0;
        b.angVel = 0;
      }
    } else {
      b.sleepTime = 0;
    }
  }
  // Remove dead bodies.
  for (let i = world.bodies.length - 1; i >= 0; i--) {
    if (world.bodies[i].dead) world.bodies.splice(i, 1);
  }
}

/** Run the fixed-step accumulator: advance `dt` seconds of game time. */
export function advance(world, dt) {
  let remaining = Math.min(dt, 0.05);
  while (remaining > 0) {
    const h = Math.min(TIME_STEP, remaining);
    stepWorld(world, h);
    remaining -= h;
  }
}

/** A radial blast: push every body away from (x, y). Returns the bodies hit. */
export function explode(world, x, y, radius, power) {
  const hit = [];
  for (const b of world.bodies) {
    if (b.isStatic || b.dead) continue;
    const dx = b.x - x;
    const dy = b.y - y;
    const dist = Math.hypot(dx, dy) || 1;
    if (dist > radius + Math.max(b.r, b.w / 2, b.h / 2)) continue;
    const fall = 1 - dist / (radius + 60);
    const f = power * Math.max(0.15, fall);
    wake(b);
    b.vx += (dx / dist) * f;
    b.vy += (dy / dist) * f - f * 0.25;
    b.angVel += (Math.random() - 0.5) * 6;
    hit.push(b);
  }
  return hit;
}

/** The body at (x, y), topmost first, or null. */
export function bodyAt(world, x, y) {
  for (let i = world.bodies.length - 1; i >= 0; i--) {
    const b = world.bodies[i];
    if (b.isStatic || b.dead) continue;
    if (b.shape === 'circle') {
      if (Math.hypot(x - b.x, y - b.y) <= b.r) return b;
    } else {
      const c = Math.cos(-b.angle);
      const s = Math.sin(-b.angle);
      const lx = (x - b.x) * c - (y - b.y) * s;
      const ly = (x - b.x) * s + (y - b.y) * c;
      if (Math.abs(lx) <= b.w / 2 && Math.abs(ly) <= b.h / 2) return b;
    }
  }
  return null;
}
