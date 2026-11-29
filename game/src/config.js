// Tumble Yard — shared constants: canvas size, physics tuning, colours.
// One job: every magic number the other modules need lives here.

export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 720;

export const GRAVITY = 1500; // px per second squared at 1x
export const MAX_BODIES = 220;
export const TIME_STEP = 1 / 120; // physics substep
export const SOLVER_ITERATIONS = 4;

// Materials: density (mass per area-ish), friction, bounce, colour, shatter flag.
export const MATERIALS = {
  rubber: { density: 0.9, friction: 0.9, restitution: 0.82, color: '#e74c3c', label: 'Rubber ball' },
  steel: { density: 4.2, friction: 0.45, restitution: 0.25, color: '#5d6d7e', label: 'Steel ball' },
  wood: { density: 0.8, friction: 0.7, restitution: 0.12, color: '#b07a3f', label: 'Wood' },
  glass: { density: 0.7, friction: 0.25, restitution: 0.3, color: '#a8d8e8', label: 'Glass', fragile: true },
  ice: { density: 0.9, friction: 0.03, restitution: 0.35, color: '#cfeefc', label: 'Ice' },
  wheel: { density: 1.1, friction: 0.25, restitution: 0.4, color: '#2c3e50', label: 'Wheel' },
  static: { density: 0, friction: 0.8, restitution: 0.1, color: '#7f8c8d', label: 'Static' },
};

// World layout (canvas coordinates).
export const GROUND_TOP = 640;
export const WORLD = {
  groundTop: GROUND_TOP,
  // Left platform and right platform with a gap between them to bridge.
  leftPlatform: { x: 90, y: 520, w: 260, h: 22 },
  rightPlatform: { x: 930, y: 520, w: 260, h: 22 },
  gap: { x0: 350, x1: 930 }, // the gap the "Bridge the gap" challenge spans
  goal: { x: 1120, y: 598, r: 42 }, // goal ring centre and radius — low enough a ground-rolling ball passes through it
  ramp: { x: 430, y: 600, w: 240, h: 20, angle: -0.42 }, // launch ramp, tilted up to the right
};

export const COLORS = {
  skyTop: '#8ec9ee',
  skyBottom: '#dceffb',
  ground: '#6b8e5a',
  groundTop: '#8fbf7a',
  platform: '#8a6f4d',
  platformTop: '#c9a06a',
  goalRing: '#f1c40f',
  goalGlow: 'rgba(241,196,15,0.25)',
  toolbar: '#2c3e50',
  toolbarActive: '#f39c12',
  hud: '#2c3e50',
  banner: '#27ae60',
};

export const CHALLENGES = [
  { id: 'stack', title: 'Stack 5 crates', hint: 'Stack five wood boxes on top of each other', points: 100 },
  { id: 'goal', title: 'Roll a ball into the goal ring', hint: 'Get any ball inside the gold ring', points: 100 },
  { id: 'bridge', title: 'Bridge the gap', hint: 'Span the gap between the two platforms with planks', points: 100 },
];

export const TOOLS = [
  { id: 'ball', key: '1', name: 'Ball', hint: 'Bouncy rubber ball' },
  { id: 'steel', key: '2', name: 'Steel Ball', hint: 'Heavy, smashes towers' },
  { id: 'box', key: '3', name: 'Box', hint: 'Wood crate' },
  { id: 'plank', key: '4', name: 'Plank', hint: 'Drag to set its angle' },
  { id: 'wheel', key: '5', name: 'Wheel', hint: 'Rolls fast, low friction' },
  { id: 'spring', key: '6', name: 'Spring', hint: 'Click two bodies to connect' },
  { id: 'rope', key: '7', name: 'Rope', hint: 'Click two bodies to tie' },
  { id: 'bomb', key: '8', name: 'Bomb', hint: 'Click to plant, it blows in a moment' },
  { id: 'flag', key: '9', name: 'Goal Flag', hint: 'Click to move the goal ring' },
  { id: 'eraser', key: '0', name: 'Eraser', hint: 'Click a body to remove it' },
  { id: 'grab', key: 'G', name: 'Grab', hint: 'Drag a live body to throw it' },
];
