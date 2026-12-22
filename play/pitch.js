import { goal, keeperDepth, radius, wallDepth } from './kick-physics.js';

const width = 800;
const height = 455;
const horizon = 91;
const cameraHeight = 1.57;

export function project(x, y, z) {
  const scale = 1500 / (7 + z);
  return { x: width / 2 + x * scale, y: horizon + (cameraHeight - y) * scale, scale };
}

function line(ctx, points, paint, width = 1) {
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (const point of points.slice(1)) ctx.lineTo(point.x, point.y);
  ctx.strokeStyle = paint;
  ctx.lineWidth = width;
  ctx.stroke();
}

function pitchLine(ctx, positions, opacity = 0.6) {
  line(ctx, positions.map(position => project(...position)), `rgba(233, 248, 231, ${opacity})`, 1.7);
}

function background(ctx) {
  const sky = ctx.createLinearGradient(0, 0, 0, horizon + 35);
  sky.addColorStop(0, '#101e32');
  sky.addColorStop(1, '#2e514e');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, horizon + 35);

  for (const x of [72, 728]) {
    const glow = ctx.createRadialGradient(x, 22, 0, x, 22, 80);
    glow.addColorStop(0, '#e0f4d06d');
    glow.addColorStop(1, '#a8dcc700');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 80, 0, 160, 104);
    ctx.fillStyle = '#dce9cc';
    ctx.fillRect(x - 17, 19, 34, 4);
    ctx.fillStyle = '#718f88';
    ctx.fillRect(x - 1, 23, 2, 59);
  }

  ctx.fillStyle = '#24383e';
  ctx.fillRect(0, 65, width, 39);
  for (let row = 0; row < 4; row++) {
    for (let i = 0; i < 50; i++) {
      ctx.fillStyle = ['#355857', '#3e5d5c', '#223e47', '#527471'][(i * 5 + row * 3) % 4];
      ctx.fillRect(i * 16 + (row % 2) * 8, 69 + 7 * row, 12, 3);
    }
  }
  ctx.fillStyle = '#486065';
  ctx.fillRect(0, 94, width, 5);

  ctx.fillStyle = '#1d5d48';
  ctx.fillRect(0, 99, width, height - 99);
  for (let far = 42, stripe = 0; far >= -3; far -= 3, stripe++) {
    const from = project(0, 0, far).y;
    const to = project(0, 0, far - 3).y;
    ctx.fillStyle = stripe % 2 ? '#1d5d48' : '#205f49';
    ctx.fillRect(0, from, width, to - from + 1);
  }

  const shade = ctx.createLinearGradient(0, 106, 0, height);
  shade.addColorStop(0, '#12252b77');
  shade.addColorStop(0.46, '#142e2900');
  shade.addColorStop(1, '#12342c44');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 104, width, height - 104);

  pitchLine(ctx, [[-18, 0, 22], [18, 0, 22]]);
  pitchLine(ctx, [[-9.16, 0, 22], [-9.16, 0, 6], [9.16, 0, 6], [9.16, 0, 22]]);
  pitchLine(ctx, [[-5.48, 0, 22], [-5.48, 0, 16.5], [5.48, 0, 16.5], [5.48, 0, 22]], 0.47);
  const arc = Array.from({ length: 25 }, (_, index) => {
    const x = (index - 12) / 2.1;
    return [x, 0, 11 - Math.sqrt(64 - x ** 2)];
  });
  pitchLine(ctx, arc, 0.4);
}

function drawGoal(ctx) {
  const w = goal.halfWidth;
  const h = goal.height;
  const z = goal.depth;
  const back = z + 2;
  const point = (x, y, depth = z) => project(x, y, depth);
  const front = [point(-w, 0), point(-w, h), point(w, h), point(w, 0)];
  const rear = [point(-w, 0, back), point(-w, h * 0.83, back), point(w, h * 0.83, back), point(w, 0, back)];

  ctx.fillStyle = '#11252a55';
  ctx.fillRect(front[1].x, front[1].y, front[2].x - front[1].x, front[0].y - front[1].y);
  const mesh = '#d4e7de57';
  line(ctx, rear, '#d7e4dd9a', 1.3);
  for (let i = 0; i < front.length; i++) line(ctx, [front[i], rear[i]], '#e1ece6a0', 1.3);
  for (let n = 0; n <= 22; n++) {
    const x = -w + n * 2 * w / 22;
    line(ctx, [point(x, h), point(x, h * 0.83, back), point(x, 0, back)], mesh);
  }
  for (let n = 0; n <= 8; n++) {
    const y = n * h / 8;
    line(ctx, [point(-w, y), point(-w, y * 0.83, back), point(w, y * 0.83, back), point(w, y)], mesh);
  }
  ctx.lineCap = 'round';
  line(ctx, front, '#f3f5e8', 4.8);
  ctx.lineCap = 'butt';
}

function circle(ctx, x, y, radius, fill) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function shadow(ctx, x, z, width) {
  const foot = project(x, 0, z);
  ctx.save();
  ctx.translate(foot.x + 2, foot.y + 1);
  ctx.scale(foot.scale, foot.scale);
  ctx.fillStyle = '#112c2a65';
  ctx.beginPath();
  ctx.ellipse(0, 0, width, 0.07, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPlayer(ctx, x, z, lift, kit, options = {}) {
  const foot = project(x, lift, z);
  shadow(ctx, x, z, options.keeper ? 0.42 : 0.28);
  ctx.save();
  ctx.translate(foot.x, foot.y);
  ctx.scale(foot.scale, foot.scale);
  ctx.rotate(options.stretch ? options.stretch * 0.57 : 0);
  const shorts = options.keeper ? '#442919' : '#182b47';
  const skin = options.skin ?? '#b7785b';
  const spread = options.keeper ? 0.24 : 0.14;
  const limb = (from, to, color, thickness) => line(ctx,
    [{ x: from[0], y: from[1] }, { x: to[0], y: to[1] }], color, thickness);
  ctx.lineCap = 'round';
  limb([-0.11, -0.78], [-spread, -0.34], shorts, 0.2);
  limb([0.11, -0.78], [spread, -0.34], shorts, 0.2);
  limb([-spread, -0.35], [-spread - 0.03, -0.08], kit, 0.13);
  limb([spread, -0.35], [spread + 0.03, -0.08], kit, 0.13);
  limb([-spread - 0.08, -0.04], [-spread, -0.04], '#132128', 0.085);
  limb([spread, -0.04], [spread + 0.08, -0.04], '#132128', 0.085);

  const arms = options.keeper ? [-0.49 + Math.min(0, options.stretch), 0.49 + Math.max(0, options.stretch)] : [-0.25, 0.25];
  const handsY = options.keeper ? -1.18 - lift * 0.7 : -0.88;
  limb([-0.19, -1.31], [arms[0], handsY], kit, 0.13);
  limb([0.19, -1.31], [arms[1], handsY], kit, 0.13);
  circle(ctx, arms[0], handsY, 0.065, options.keeper ? '#eeeee2' : skin);
  circle(ctx, arms[1], handsY, 0.065, options.keeper ? '#eeeee2' : skin);

  ctx.fillStyle = kit;
  ctx.beginPath();
  ctx.roundRect(-0.22, -1.44, 0.44, 0.68, 0.095);
  ctx.fill();
  ctx.fillStyle = options.keeper ? '#64401d' : '#a8c9db';
  ctx.fillRect(-0.105, -1.2, 0.21, 0.045);
  circle(ctx, 0, -1.58, 0.132, skin);
  limb([-0.092, -1.66], [0.08, -1.66], '#192320', 0.066);
  ctx.restore();
}

function drawBall(ctx, ball, outcome) {
  shadow(ctx, ball.x, ball.z, radius * 1.15);
  const point = project(ball.x, ball.y, ball.z);
  const r = radius * point.scale;
  const shade = ctx.createRadialGradient(point.x - r * 0.35, point.y - r * 0.32, r * 0.1, point.x, point.y, r);
  shade.addColorStop(0, '#ffffff');
  shade.addColorStop(0.72, '#f1f2e5');
  shade.addColorStop(1, '#a3bbb2');
  if (outcome === 'goal') {
    ctx.shadowColor = '#8ff3b9';
    ctx.shadowBlur = 12;
  }
  circle(ctx, point.x, point.y, r, shade);
  ctx.shadowBlur = 0;
  ctx.save();
  ctx.translate(point.x, point.y);
  ctx.rotate(ball.z * 0.98);
  for (const [x, y] of [[-0.1, -0.13], [0.66, 0.3], [-0.42, 0.72]]) {
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const angle = i * Math.PI * 2 / 5;
      ctx.lineTo(r * (x + 0.18 * Math.cos(angle)), r * (y + 0.18 * Math.sin(angle)));
    }
    ctx.fillStyle = '#245955';
    ctx.fill();
  }
  ctx.restore();
}

function drawAim(ctx, spot) {
  const point = project(spot.x, spot.y, spot.z);
  const y = Math.max(14, point.y);
  ctx.beginPath();
  ctx.arc(point.x, y, 9, 0, Math.PI * 2);
  ctx.fillStyle = '#122c2fbb';
  ctx.fill();
  ctx.strokeStyle = '#f3e386';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  circle(ctx, point.x, y, 2, '#fff2a6');
}

export function render(ctx, shot, spot, trail) {
  background(ctx);
  drawGoal(ctx);
  const { ball, keeper, setup, wallJump } = shot;
  for (let i = 0; i < trail.length; i++) {
    const position = trail[i];
    const point = project(position.x, position.y, position.z);
    circle(ctx, point.x, point.y, 0.24 * radius * point.scale,
      `rgba(239, 248, 218, ${0.42 * (i + 1) / trail.length})`);
  }
  const elements = [
    { z: keeperDepth, draw: () => drawPlayer(ctx, keeper.x, keeperDepth, keeper.lift, '#e4ab49',
      { keeper: true, stretch: keeper.stretch }) },
    ...[-0.65, 0, 0.65].map((offset, i) => ({
      z: wallDepth + i * 0.035,
      draw: () => drawPlayer(ctx, setup.wall + offset, wallDepth + i * 0.035, wallJump,
        '#316b9e', { skin: ['#a6664e', '#b97e5d', '#624535'][i] }),
    })),
    { z: ball.z, draw: () => drawBall(ctx, ball, shot.outcome) },
  ];
  elements.sort((a, b) => b.z - a.z).forEach(element => element.draw());
  if (spot) drawAim(ctx, spot);
}
