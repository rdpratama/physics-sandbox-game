// Tumble Yard — scene setup. One job: build the static world (ground, platforms,
// ramp, goal ring, walls) and the starter scene, plus the named screenshot scenes.

import { CANVAS_WIDTH, CANVAS_HEIGHT, WORLD } from './config.js';
import { createBody, addBody } from './physics.js';

function staticBox(world, x, y, w, h, angle = 0) {
  const b = createBody({ shape: 'box', x, y, w, h, angle, material: 'static', isStatic: true });
  addBody(world, b);
  return b;
}

/** Ground, side platforms, launch ramp and invisible edge walls. */
export function buildStaticWorld(world) {
  staticBox(world, CANVAS_WIDTH / 2, WORLD.groundTop + 40, CANVAS_WIDTH + 80, 80); // ground
  staticBox(world, -20, CANVAS_HEIGHT / 2, 40, CANVAS_HEIGHT + 80); // left wall
  staticBox(world, CANVAS_WIDTH + 20, CANVAS_HEIGHT / 2, 40, CANVAS_HEIGHT + 80); // right wall
  staticBox(world, CANVAS_WIDTH / 2, -20, CANVAS_WIDTH + 80, 40); // ceiling
  const lp = WORLD.leftPlatform;
  staticBox(world, lp.x + lp.w / 2, lp.y + lp.h / 2, lp.w, lp.h);
  const rp = WORLD.rightPlatform;
  staticBox(world, rp.x + rp.w / 2, rp.y + rp.h / 2, rp.w, rp.h);
  const ramp = WORLD.ramp;
  staticBox(world, ramp.x + ramp.w / 2, ramp.y, ramp.w, ramp.h, ramp.angle);
}

/** The starter scene on load: a wood tower, a ramp-side crate stack, a glass pane
 *  and a rubber ball, so the first frame already shows a built scene. */
export function buildStarterScene(world) {
  const towerX = 220;
  const box = 46;
  const baseY = WORLD.groundTop - box / 2;
  // A 4-high tower: two crates per level, alternating orientation.
  for (let level = 0; level < 4; level++) {
    const y = baseY - level * box;
    if (level % 2 === 0) {
      addBody(world, createBody({ shape: 'box', x: towerX - 24, y, w: box, h: box, material: 'wood' }));
      addBody(world, createBody({ shape: 'box', x: towerX + 24, y, w: box, h: box, material: 'wood' }));
    } else {
      addBody(world, createBody({ shape: 'box', x: towerX, y, w: box * 2 + 4, h: box, material: 'wood' }));
    }
  }
  // Plank roof on the tower.
  addBody(world, createBody({ shape: 'box', x: towerX, y: baseY - 4 * box - 12, w: 150, h: 14, material: 'wood' }));
  // A glass pane leaning on the tower's side.
  addBody(world, createBody({ shape: 'box', x: towerX + 96, y: baseY - 30, w: 12, h: 84, angle: 0.22, material: 'glass' }));
  // A rubber ball resting on the ramp, ready to roll.
  addBody(world, createBody({ shape: 'circle', x: 470, y: 540, r: 24, material: 'rubber' }));
  // Two crates stacked on the left platform.
  addBody(world, createBody({ shape: 'box', x: 180, y: WORLD.leftPlatform.y - 23, w: 46, h: 46, material: 'wood' }));
  addBody(world, createBody({ shape: 'box', x: 180, y: WORLD.leftPlatform.y - 69, w: 46, h: 46, material: 'wood' }));
  // A steel ball up high on the right platform, ready to drop.
  addBody(world, createBody({ shape: 'circle', x: 1080, y: WORLD.rightPlatform.y - 30, r: 26, material: 'steel' }));
}

/** Screenshot scene: tower mid-collapse — tower plus a steel ball dropped on it. */
export function buildCollapseScene(world) {
  buildStarterScene(world);
  const ball = createBody({ shape: 'circle', x: 220, y: 120, r: 30, material: 'steel', vy: 60 });
  addBody(world, ball);
  return ball;
}

/** Screenshot scene: a plank-and-wheel vehicle mid-flight off the ramp toward the goal.
 *  Spawned just past the ramp's high end, already airborne, with stiff axle springs
 *  so it holds together in flight. */
export function buildVehicleScene(world) {
  // Vehicle: two wheels joined by a plank body (a box), with a crate on top.
  const wheelL = createBody({ shape: 'circle', x: 700, y: 500, r: 26, material: 'wheel' });
  const wheelR = createBody({ shape: 'circle', x: 820, y: 500, r: 26, material: 'wheel' });
  const chassis = createBody({ shape: 'box', x: 760, y: 462, w: 150, h: 18, angle: -0.12, material: 'wood' });
  const crate = createBody({ shape: 'box', x: 760, y: 428, w: 44, h: 44, material: 'wood' });
  addBody(world, wheelL);
  addBody(world, wheelR);
  addBody(world, chassis);
  addBody(world, crate);
  // Springs act as the axles holding the wheels to the chassis: stiff, so the
  // vehicle holds together while it flies.
  world.springs.push(
    { a: wheelL, b: chassis, ax: 0, ay: 0, bx: -60, by: 0, rest: 38, stiffness: 6000, damping: 40, kind: 'spring' },
    { a: wheelR, b: chassis, ax: 0, ay: 0, bx: 60, by: 0, rest: 38, stiffness: 6000, damping: 40, kind: 'spring' },
  );
  for (const b of [wheelL, wheelR, chassis, crate]) {
    b.vx = 430;
    b.vy = -70;
  }
  return { wheelL, wheelR, chassis };
}

/** Screenshot scene: a tall player-built structure, bomb planted at its base. */
export function buildBombScene(world) {
  const cx = 640;
  const box = 48;
  const baseY = WORLD.groundTop - box / 2;
  for (let level = 0; level < 6; level++) {
    const y = baseY - level * box;
    addBody(world, createBody({ shape: 'box', x: cx - 26, y, w: box, h: box, material: 'wood' }));
    addBody(world, createBody({ shape: 'box', x: cx + 26, y, w: box, h: box, material: 'wood' }));
    if (level === 2 || level === 4) {
      addBody(world, createBody({ shape: 'box', x: cx, y: y - box / 2 - 8, w: 140, h: 12, material: 'glass' }));
    }
  }
  addBody(world, createBody({ shape: 'box', x: cx, y: baseY - 6 * box - 10, w: 150, h: 14, material: 'wood' }));
  addBody(world, createBody({ shape: 'circle', x: cx - 160, y: baseY - 24, r: 22, material: 'rubber' }));
  addBody(world, createBody({ shape: 'circle', x: cx + 170, y: baseY - 28, r: 26, material: 'steel' }));
  return { x: cx, y: baseY - 10 };
}

/** Screenshot scene: a ball rolling into the goal ring, challenge banner pending. */
export function buildGoalScene(world) {
  const ball = createBody({ shape: 'circle', x: 980, y: 560, r: 24, material: 'rubber', vx: 200 });
  addBody(world, ball);
  addBody(world, createBody({ shape: 'box', x: 300, y: WORLD.groundTop - 23, w: 46, h: 46, material: 'wood' }));
  addBody(world, createBody({ shape: 'box', x: 300, y: WORLD.groundTop - 69, w: 46, h: 46, material: 'wood' }));
  addBody(world, createBody({ shape: 'box', x: 300, y: WORLD.groundTop - 115, w: 46, h: 46, material: 'wood' }));
  return ball;
}
