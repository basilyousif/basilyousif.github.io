export const goal = { depth: 22, halfWidth: 3.66, height: 2.44 };
export const wallDepth = 8.5;
export const keeperDepth = 21;
export const radius = 0.11;
export const aimWidth = 4.5;
export const step = 1 / 120;

const gravity = 9.8;
const wallHalfWidth = 0.93;
const saveReach = 0.54;
const setups = [
  { wall: -0.58, keeper: 0.55, reaction: 0.26, error: -0.19 },
  { wall: 0.54, keeper: -0.22, reaction: 0.23, error: 0.24 },
  { wall: -0.62, keeper: 0.18, reaction: 0.29, error: -0.16 },
  { wall: 0.16, keeper: 0.33, reaction: 0.22, error: 0.21 },
  { wall: 0.68, keeper: -0.12, reaction: 0.25, error: -0.18 },
];

export const roundLength = setups.length;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function controlsToVelocity(aim, power, height) {
  const forward = 13 + 17 * power / 100;
  const angle = (3 + 17 * height / 100) * Math.PI / 180;
  return { vx: aim * aimWidth * forward / goal.depth, vy: forward * Math.tan(angle), vz: forward };
}

export function projectedSpot(aim, power, height) {
  const { vx, vy, vz } = controlsToVelocity(aim, power, height);
  const time = goal.depth / vz;
  return { x: vx * time, y: Math.max(radius, radius + vy * time - gravity * time ** 2 / 2), z: goal.depth };
}

export function newShot(index, aim, power, height) {
  const setup = setups[index];
  return {
    setup,
    keeper: { x: setup.keeper, lift: 0, stretch: 0, direction: 0, target: null },
    wallJump: 0,
    ball: { x: 0, y: radius, z: 0, ...controlsToVelocity(aim, power, height), rolling: false },
    time: 0,
    outcome: null,
  };
}

function moveKeeper(shot) {
  const { keeper, setup, ball, time } = shot;
  if (time < setup.reaction) return;

  if (keeper.target === null) {
    const remaining = Math.max(0, (keeperDepth - ball.z) / ball.vz);
    keeper.target = clamp(ball.x + ball.vx * remaining + setup.error, -3.25, 3.25);
    const distance = keeper.target - keeper.x;
    keeper.direction = Math.abs(distance) > 0.8 ? Math.sign(distance) : 0;
    keeper.high = ball.y + ball.vy * remaining - gravity * remaining ** 2 / 2 > 1.55;
  }

  const widthPerStep = 2.95 * step;
  keeper.x += clamp(keeper.target - keeper.x, -widthPerStep, widthPerStep);
  const dive = clamp((time - setup.reaction - 0.09) / 0.27, 0, 1);
  keeper.stretch = keeper.direction * 0.49 * dive;
  keeper.lift = keeper.high ? 0.32 * dive : 0;
}

function crossPlane(previous, ball, depth) {
  if (previous.z >= depth || ball.z < depth) return null;
  const fraction = (depth - previous.z) / (ball.z - previous.z);
  return {
    x: previous.x + (ball.x - previous.x) * fraction,
    y: previous.y + (ball.y - previous.y) * fraction,
    z: depth,
  };
}

function stopAt(shot, point, outcome) {
  Object.assign(shot.ball, point);
  shot.outcome = outcome;
}

export function tick(shot) {
  if (shot.outcome) return;

  const { ball, keeper, setup } = shot;
  const previous = { x: ball.x, y: ball.y, z: ball.z };
  shot.time += step;
  moveKeeper(shot);
  shot.wallJump = 0.19 * Math.sin(Math.PI * clamp((shot.time - 0.14) / 0.47, 0, 1));
  ball.x += ball.vx * step;
  ball.z += ball.vz * step;

  if (ball.rolling) {
    ball.vz *= 1 - 1.25 * step;
    ball.vx *= 1 - 1.25 * step;
  } else {
    ball.y += ball.vy * step - gravity * step ** 2 / 2;
    ball.vy -= gravity * step;
    if (ball.y < radius) {
      ball.y = radius;
      ball.vy *= -0.47;
      ball.vx *= 0.82;
      ball.vz *= 0.82;
      ball.rolling = ball.vy < 1.05;
    }
  }

  const wall = crossPlane(previous, ball, wallDepth);
  if (wall && Math.abs(wall.x - setup.wall) <= wallHalfWidth + radius && wall.y <= 1.72 + shot.wallJump + radius) {
    stopAt(shot, wall, 'wall');
    return;
  }

  const save = crossPlane(previous, ball, keeperDepth);
  if (save && save.y <= 1.91 + keeper.lift + radius
      && save.x >= keeper.x - saveReach + Math.min(0, keeper.stretch) - radius
      && save.x <= keeper.x + saveReach + Math.max(0, keeper.stretch) + radius) {
    stopAt(shot, save, 'save');
    return;
  }

  const target = crossPlane(previous, ball, goal.depth);
  if (target) {
    const x = Math.abs(target.x);
    if (x < goal.halfWidth - radius && target.y < goal.height - radius) stopAt(shot, target, 'goal');
    else if (Math.abs(x - goal.halfWidth) <= radius && target.y <= goal.height + radius) stopAt(shot, target, 'post');
    else if (Math.abs(target.y - goal.height) <= radius && x <= goal.halfWidth) stopAt(shot, target, 'bar');
    else stopAt(shot, target, target.y > goal.height ? 'high' : 'wide');
    return;
  }

  if (shot.time > 4 || ball.vz < 2) shot.outcome = 'short';
}
