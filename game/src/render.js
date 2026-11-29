// Tumble Yard — canvas drawing. One job: draw the world, the bodies with
// procedural material texture, and the effects (dust, explosion, trails, shake).

import { CANVAS_WIDTH, CANVAS_HEIGHT, COLORS, WORLD, MATERIALS } from './config.js';

/** Particles: dust puffs, explosion debris, glass shards of light. */
export function createEffects() {
  return { particles: [], shake: 0, flash: 0 };
}

export function addDust(effects, x, y, count, color = '#cbb98f') {
  for (let i = 0; i < count; i++) {
    effects.particles.push({
      kind: 'dust',
      x: x + (Math.random() - 0.5) * 24,
      y: y + (Math.random() - 0.5) * 12,
      vx: (Math.random() - 0.5) * 90,
      vy: -Math.random() * 70 - 10,
      life: 0.5 + Math.random() * 0.5,
      maxLife: 1,
      size: 3 + Math.random() * 6,
      color,
    });
  }
}

export function addExplosion(effects, x, y) {
  effects.flash = 1;
  effects.shake = 16;
  for (let i = 0; i < 42; i++) {
    const a = Math.random() * Math.PI * 2;
    const speed = 120 + Math.random() * 420;
    effects.particles.push({
      kind: 'spark',
      x,
      y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed - 60,
      life: 0.4 + Math.random() * 0.6,
      maxLife: 1,
      size: 2 + Math.random() * 5,
      color: ['#f39c12', '#e74c3c', '#f1c40f', '#7f8c8d'][Math.floor(Math.random() * 4)],
    });
  }
  addDust(effects, x, y, 14, '#8a7a5a');
}

export function addGlassBurst(effects, x, y) {
  for (let i = 0; i < 10; i++) {
    const a = Math.random() * Math.PI * 2;
    const speed = 60 + Math.random() * 200;
    effects.particles.push({
      kind: 'spark',
      x,
      y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      life: 0.3 + Math.random() * 0.3,
      maxLife: 0.6,
      size: 2 + Math.random() * 3,
      color: '#bfe9f5',
    });
  }
}

function updateEffects(effects, dt) {
  for (let i = effects.particles.length - 1; i >= 0; i--) {
    const p = effects.particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      effects.particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 320 * dt;
    p.vx *= 0.985;
  }
  effects.shake = Math.max(0, effects.shake - dt * 34);
  effects.flash = Math.max(0, effects.flash - dt * 2.4);
}

function drawBody(ctx, b) {
  const mat = MATERIALS[b.material] ?? MATERIALS.wood;
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.angle);
  if (b.shape === 'circle') {
    // Squash and stretch: stretch along the velocity when moving fast.
    const speed = Math.hypot(b.vx, b.vy);
    if (speed > 260 && !b.isStatic) {
      const stretch = Math.min(0.22, speed / 4000);
      const ang = Math.atan2(b.vy, b.vx);
      ctx.rotate(ang - b.angle);
      ctx.scale(1 + stretch, 1 - stretch * 0.7);
      ctx.rotate(-(ang - b.angle));
    }
    // Motion trail.
    if (b.trail.length > 1) {
      ctx.strokeStyle = mat.color;
      ctx.globalAlpha = 0.25;
      ctx.lineWidth = b.r * 0.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(b.trail[0].x - b.x, b.trail[0].y - b.y);
      for (const p of b.trail) ctx.lineTo(p.x - b.x, p.y - b.y);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.beginPath();
    ctx.arc(0, 0, b.r, 0, Math.PI * 2);
    ctx.fillStyle = mat.color;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.stroke();
    // Shine + material marks.
    ctx.beginPath();
    ctx.arc(-b.r * 0.3, -b.r * 0.35, b.r * 0.35, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fill();
    if (b.material === 'steel') {
      ctx.beginPath();
      ctx.arc(0, 0, b.r * 0.55, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-b.r * 0.6, 0);
      ctx.lineTo(b.r * 0.6, 0);
      ctx.strokeStyle = 'rgba(0,0,0,0.25)';
      ctx.stroke();
    }
    if (b.material === 'wheel') {
      ctx.beginPath();
      ctx.arc(0, 0, b.r * 0.45, 0, Math.PI * 2);
      ctx.fillStyle = '#95a5a6';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, 0, b.r * 0.16, 0, Math.PI * 2);
      ctx.fillStyle = '#2c3e50';
      ctx.fill();
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * b.r * 0.2, Math.sin(a) * b.r * 0.2);
        ctx.lineTo(Math.cos(a) * b.r * 0.9, Math.sin(a) * b.r * 0.9);
        ctx.strokeStyle = 'rgba(0,0,0,0.3)';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
    }
    if (b.material === 'glass') {
      ctx.beginPath();
      ctx.moveTo(-b.r * 0.5, b.r * 0.4);
      ctx.lineTo(b.r * 0.4, -b.r * 0.6);
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  } else {
    const hw = b.w / 2;
    const hh = b.h / 2;
    ctx.beginPath();
    ctx.rect(-hw, -hh, b.w, b.h);
    ctx.fillStyle = b.isStatic ? COLORS.platform : mat.color;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
    ctx.stroke();
    if (b.material === 'wood' && !b.isStatic) {
      // Wood grain: two darker lines along the plank.
      ctx.beginPath();
      ctx.moveTo(-hw + 4, -hh * 0.35);
      ctx.lineTo(hw - 4, -hh * 0.35);
      ctx.moveTo(-hw + 4, hh * 0.35);
      ctx.lineTo(hw - 4, hh * 0.35);
      ctx.strokeStyle = 'rgba(90,50,10,0.4)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      // End caps.
      ctx.fillStyle = 'rgba(0,0,0,0.15)';
      ctx.fillRect(-hw, -hh, 5, b.h);
      ctx.fillRect(hw - 5, -hh, 5, b.h);
    }
    if (b.material === 'glass' && !b.isStatic) {
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fillRect(-hw + 3, -hh + 3, b.w - 6, 5);
      ctx.beginPath();
      ctx.moveTo(-hw + 8, hh - 4);
      ctx.lineTo(hw - 8, -hh + 4);
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    if (b.material === 'ice' && !b.isStatic) {
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.fillRect(-hw + 3, -hh + 3, b.w - 6, 6);
    }
  }
  ctx.restore();
}

function drawSpring(ctx, s) {
  const ax = s.a.x + s.ax * Math.cos(s.a.angle) - s.ay * Math.sin(s.a.angle);
  const ay = s.a.y + s.ax * Math.sin(s.a.angle) + s.ay * Math.cos(s.a.angle);
  const bx = s.b.x + s.bx * Math.cos(s.b.angle) - s.by * Math.sin(s.b.angle);
  const by = s.b.y + s.bx * Math.sin(s.b.angle) + s.by * Math.cos(s.b.angle);
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  const segments = 8;
  const dx = bx - ax;
  const dy = by - ay;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  for (let i = 1; i < segments; i++) {
    const t = i / segments;
    const off = (i % 2 === 0 ? 1 : -1) * 7;
    ctx.lineTo(ax + dx * t + nx * off, ay + dy * t + ny * off);
  }
  ctx.lineTo(bx, by);
  ctx.strokeStyle = '#8e44ad';
  ctx.lineWidth = 3;
  ctx.stroke();
}

function drawRope(ctx, r) {
  const ax = r.a.x + r.ax;
  const ay = r.a.y + r.ay;
  const bx = r.b.x + r.bx;
  const by = r.b.y + r.by;
  const sag = Math.max(0, (r.rest - Math.hypot(bx - ax, by - ay)) * 0.4);
  const mx = (ax + bx) / 2;
  const my = (ay + by) / 2 + sag;
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.quadraticCurveTo(mx, my, bx, by);
  ctx.strokeStyle = '#6e4b1f';
  ctx.lineWidth = 3;
  ctx.stroke();
}

/** Draw the whole scene: sky, world, bodies, constraints, effects. */
export function drawScene(ctx, world, effects, goal, dt) {
  updateEffects(effects, dt);
  ctx.save();
  if (effects.shake > 0.3) {
    ctx.translate((Math.random() - 0.5) * effects.shake, (Math.random() - 0.5) * effects.shake);
  }
  // Sky.
  const sky = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
  sky.addColorStop(0, COLORS.skyTop);
  sky.addColorStop(1, COLORS.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(-20, -20, CANVAS_WIDTH + 40, CANVAS_HEIGHT + 40);
  // Distant hills.
  ctx.fillStyle = 'rgba(120,170,110,0.35)';
  ctx.beginPath();
  ctx.moveTo(0, WORLD.groundTop);
  ctx.quadraticCurveTo(300, 540, 640, WORLD.groundTop);
  ctx.quadraticCurveTo(980, 560, CANVAS_WIDTH, WORLD.groundTop);
  ctx.lineTo(CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.lineTo(0, CANVAS_HEIGHT);
  ctx.closePath();
  ctx.fill();
  // Goal ring.
  ctx.save();
  ctx.translate(goal.x, goal.y);
  ctx.beginPath();
  ctx.arc(0, 0, goal.r + 14, 0, Math.PI * 2);
  ctx.fillStyle = COLORS.goalGlow;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, goal.r, 0, Math.PI * 2);
  ctx.lineWidth = 6;
  ctx.strokeStyle = COLORS.goalRing;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, goal.r - 8, 0, Math.PI * 2);
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(241,196,15,0.6)';
  ctx.stroke();
  ctx.fillStyle = '#7d6608';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('GOAL', 0, 1);
  ctx.restore();
  // Static world bodies (ground, platforms, ramp).
  for (const b of world.bodies) {
    if (!b.isStatic) continue;
    if (b.y > WORLD.groundTop) {
      // Ground: grassy top strip.
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.fillStyle = COLORS.ground;
      ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
      ctx.fillStyle = COLORS.groundTop;
      ctx.fillRect(-b.w / 2, -b.h / 2, b.w, 10);
      ctx.restore();
    } else {
      drawBody(ctx, b);
    }
  }
  // Gap marker under the bridge gap.
  ctx.fillStyle = 'rgba(44,62,80,0.55)';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('— BRIDGE THE GAP —', (WORLD.gap.x0 + WORLD.gap.x1) / 2, WORLD.leftPlatform.y + 52);
  // Constraints under bodies.
  for (const s of world.springs) drawSpring(ctx, s);
  for (const r of world.ropes) drawRope(ctx, r);
  // Dynamic bodies.
  for (const b of world.bodies) {
    if (b.isStatic || b.dead) continue;
    drawBody(ctx, b);
  }
  // Particles.
  for (const p of effects.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (p.kind === 'dust' ? 1 + (1 - p.life / p.maxLife) : 1), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Explosion flash.
  if (effects.flash > 0) {
    ctx.fillStyle = `rgba(255,220,120,${effects.flash * 0.35})`;
    ctx.fillRect(-20, -20, CANVAS_WIDTH + 40, CANVAS_HEIGHT + 40);
  }
  ctx.restore();
}
