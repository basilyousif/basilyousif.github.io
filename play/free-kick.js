import { aimWidth, goal, newShot, projectedSpot, roundLength, step, tick } from './kick-physics.js';
import { project, render } from './pitch.js';

const game = document.querySelector('.play-area');
const pitch = document.querySelector('.pitch');
const draw = pitch.getContext('2d');
const kick = document.querySelector('.kick');
const power = document.querySelector('#power');
const height = document.querySelector('#height');
const powerNumber = document.querySelector('#power-value');
const heightNumber = document.querySelector('#height-value');
const goalsLabel = document.querySelector('#goals');
const attemptLabel = document.querySelector('#attempt');
const status = document.querySelector('.game-status');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const center = project(0, 0, goal.depth);
const logicalWidth = pitch.width;
const density = Math.min(devicePixelRatio || 1, 2);

pitch.width *= density;
pitch.height *= density;
draw.scale(density, density);

const results = {
  goal: 'Goal!',
  save: 'Saved by the keeper.',
  wall: 'Blocked by the wall.',
  high: 'Over the bar.',
  wide: 'Just wide.',
  post: 'Off the post.',
  bar: 'Off the crossbar.',
  short: 'The shot fell short.',
};

let aim = 0;
let attempt = 0;
let goals = 0;
let phase = 'ready';
let shot;
let trail = [];

function paint() {
  const spot = phase === 'ready' ? projectedSpot(aim, Number(power.value), Number(height.value)) : null;
  render(draw, shot, spot, trail);
}

function setAim(value) {
  aim = Math.max(-1, Math.min(1, value));
  const amount = Math.round(Math.abs(aim) * 100);
  pitch.setAttribute('aria-valuenow', String(Math.round(aim * 100)));
  pitch.setAttribute('aria-valuetext', amount ? `${amount}% ${aim < 0 ? 'left' : 'right'}` : 'Center of goal');
  paint();
}

function updateControls() {
  powerNumber.value = `${power.value}%`;
  heightNumber.value = `${height.value}%`;
  const ready = phase === 'ready';
  power.disabled = !ready;
  height.disabled = !ready;
  pitch.setAttribute('aria-disabled', String(!ready));
  kick.setAttribute('aria-disabled', String(phase === 'shooting'));
  if (phase === 'ready') kick.textContent = 'Shoot';
  else if (phase === 'shooting') kick.textContent = 'In flight';
  else kick.textContent = attempt + 1 === roundLength ? 'Play again' : 'Next kick';
}

function prepare() {
  phase = 'ready';
  shot = newShot(attempt, aim, Number(power.value), Number(height.value));
  trail = [];
  status.textContent = '';
  attemptLabel.textContent = String(attempt + 1);
  goalsLabel.textContent = String(goals);
  updateControls();
  paint();
}

function finish() {
  phase = 'result';
  if (shot.outcome === 'goal') goals++;
  goalsLabel.textContent = String(goals);
  const final = attempt + 1 === roundLength ? ` Final score ${goals} of ${roundLength}.` : '';
  status.textContent = results[shot.outcome] + final;
  updateControls();
  paint();
}

function shoot() {
  phase = 'shooting';
  shot = newShot(attempt, aim, Number(power.value), Number(height.value));
  updateControls();
  status.textContent = '';

  if (reducedMotion.matches) {
    while (!shot.outcome) tick(shot);
    finish();
    return;
  }

  let lastFrame = performance.now();
  let remainder = 0;
  let nextTrail = 0;
  function animate(now) {
    remainder += Math.max(0, Math.min((now - lastFrame) / 1000, 0.08));
    lastFrame = now;
    while (remainder >= step && !shot.outcome) {
      tick(shot);
      remainder -= step;
      if (shot.time >= nextTrail) {
        trail.push({ ...shot.ball });
        if (trail.length > 7) trail.shift();
        nextTrail += 0.032;
      }
    }
    if (shot.outcome) finish();
    else {
      paint();
      requestAnimationFrame(animate);
    }
  }
  requestAnimationFrame(animate);
}

function nextAction() {
  if (phase === 'ready') shoot();
  else if (phase === 'result') {
    attempt++;
    if (attempt === roundLength) {
      attempt = 0;
      goals = 0;
      power.value = power.defaultValue;
      height.value = height.defaultValue;
      setAim(0);
    }
    prepare();
  }
}

pitch.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button !== 0 || phase !== 'ready') return;
  const rect = pitch.getBoundingClientRect();
  const x = (event.clientX - rect.left) * logicalWidth / rect.width;
  setAim((x - center.x) / (center.scale * aimWidth));
});

pitch.addEventListener('keydown', event => {
  if (event.code === 'Space' || event.key === 'Enter') {
    event.preventDefault();
    if (!event.repeat) nextAction();
    return;
  }
  const directions = { ArrowLeft: aim - 0.08, ArrowRight: aim + 0.08, Home: -1, End: 1 };
  if (phase === 'ready' && Object.hasOwn(directions, event.key)) {
    event.preventDefault();
    setAim(directions[event.key]);
  }
});

for (const input of [power, height]) {
  input.addEventListener('input', () => {
    updateControls();
    paint();
  });
}

kick.addEventListener('click', nextAction);
prepare();
game.hidden = false;
