// Tumble Yard — goals and scoring. One job: the three challenges, their checks,
// the score, and the complete banner.

import { CHALLENGES, WORLD } from './config.js';

export function createChallenges() {
  return {
    done: { stack: false, goal: false, bridge: false },
    score: 0,
    ballsInGoal: 0,
    banner: null, // {title, text, until}
    bannerQueue: [],
  };
}

/** A wood box counts as stacked when it rests above the ground, nearly still. */
function countStackedBoxes(world) {
  let count = 0;
  for (const b of world.bodies) {
    if (b.dead || b.isStatic || b.shape !== 'box' || b.material !== 'wood') continue;
    const speed = Math.hypot(b.vx, b.vy);
    const aboveGround = b.y + b.h / 2 < WORLD.groundTop - 8;
    if (aboveGround && speed < 40) count++;
  }
  return count;
}

/** A plank bridges the gap when it lies roughly level across it, resting. */
function bridgeBuilt(world) {
  for (const b of world.bodies) {
    if (b.dead || b.isStatic || b.shape !== 'box' || b.material !== 'wood') continue;
    if (b.w < 120) continue; // only planks (long thin boxes) count
    const level = Math.abs(Math.sin(b.angle)) < 0.22;
    const spans = b.x - b.w / 2 < WORLD.gap.x0 + 60 && b.x + b.w / 2 > WORLD.gap.x1 - 60;
    const height = Math.abs(b.y - WORLD.leftPlatform.y) < 70;
    const speed = Math.hypot(b.vx, b.vy);
    if (level && spans && height && speed < 60) return true;
  }
  return false;
}

/** Any ball inside the goal ring? */
function ballInGoal(world, goal) {
  for (const b of world.bodies) {
    if (b.dead || b.isStatic || b.shape !== 'circle') continue;
    if (Math.hypot(b.x - goal.x, b.y - goal.y) < goal.r - 4) return b;
  }
  return null;
}

function complete(ch, id, title, points) {
  if (ch.done[id]) return;
  ch.done[id] = true;
  ch.score += points;
  ch.bannerQueue.push({ title: 'Challenge complete!', text: `${title}  +${points} pts`, until: performance.now() + 3200 });
  return true;
}

/** Check all three challenges; returns true when one just completed. */
export function checkChallenges(ch, world, goal) {
  let hit = false;
  if (!ch.done.stack && countStackedBoxes(world) >= 5) {
    hit = complete(ch, 'stack', 'Stack 5 crates', 100) || hit;
  }
  if (!ch.done.goal && ballInGoal(world, goal) !== null) {
    ch.ballsInGoal += 1;
    ch.score += 25;
    hit = complete(ch, 'goal', 'Ball in the goal ring', 100) || hit;
  }
  if (!ch.done.bridge && bridgeBuilt(world)) {
    hit = complete(ch, 'bridge', 'Bridge the gap', 100) || hit;
  }
  return hit;
}

/** Current banner to show (or null). */
export function currentBanner(ch) {
  const now = performance.now();
  while (ch.bannerQueue.length > 0 && ch.bannerQueue[0].until < now) ch.bannerQueue.shift();
  return ch.bannerQueue.length > 0 ? ch.bannerQueue[0] : null;
}

/** The challenge list for the HUD: id, title, done. */
export function challengeList(ch) {
  return CHALLENGES.map((c) => ({ id: c.id, title: c.title, hint: c.hint, points: c.points, done: !!ch.done[c.id] }));
}
