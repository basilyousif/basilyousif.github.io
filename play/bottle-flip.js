(() => {
  const root = document.documentElement;
  const game = document.querySelector('.play-area');
  const desk = document.querySelector('.desk');
  const paint = desk.getContext('2d');
  const flip = document.querySelector('.flip');
  const meter = document.querySelector('.power-track');
  const powerFill = document.querySelector('.power-fill');
  const powerTarget = document.querySelector('.power-target');
  const status = document.querySelector('.game-status');
  const streakLabel = document.querySelector('#streak');
  const bestLabel = document.querySelector('#best');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const floor = 262;
  const bottleHeight = 80;
  const bottleWidth = 34;
  const gravity = 840;
  const turn = 2 * Math.PI;
  const step = 1 / 120;
  const restingPose = { x: 215, y: floor - bottleHeight / 2, angle: 0 };
  const openingPower = 0.61;
  const possibleTargets = [0.43, 0.51, 0.585, 0.655, 0.735, 0.81];
  const recordKey = 'basil-portfolio-bottle-best';
  const colors = {
    light: { wall: '#edf1ee', desk: '#d2dbd2', edge: '#b1beb2', shadow: '#263d3628', stripe: '#88631d' },
    dark: { wall: '#222b28', desk: '#303c36', edge: '#4e6056', shadow: '#0e151380', stripe: '#e5bd69' },
  };

  let pose = restingPose;
  let state = 'ready';
  let pointer;
  let power = 0;
  let frameId;
  let streak = 0;
  let best = 0;
  let targetAnchor = openingPower;
  let target = makeTarget(targetAnchor);

  try {
    best = Math.max(0, Number.parseInt(localStorage.getItem(recordKey), 10) || 0);
  } catch {
    // The personal best still works during this visit when storage is unavailable.
  }

  function drawBottle() {
    paint.save();
    paint.translate(pose.x, pose.y);
    paint.rotate(pose.angle);
    paint.fillStyle = '#116b5d';
    paint.beginPath();
    paint.moveTo(-8, -33);
    paint.lineTo(-8, -23);
    paint.quadraticCurveTo(-17, -17, -17, -10);
    paint.lineTo(-17, 32);
    paint.quadraticCurveTo(-17, 40, -9, 40);
    paint.lineTo(9, 40);
    paint.quadraticCurveTo(17, 40, 17, 32);
    paint.lineTo(17, -10);
    paint.quadraticCurveTo(17, -17, 8, -23);
    paint.lineTo(8, -33);
    paint.closePath();
    paint.fill();
    paint.fillStyle = '#eaf0cf';
    paint.fillRect(-17, -3, 34, 20);
    paint.fillStyle = '#ced9a9';
    paint.fillRect(-17, 11, 34, 6);
    paint.fillStyle = '#dcac54';
    paint.beginPath();
    paint.roundRect(-10, -40, 20, 8, 2);
    paint.fill();
    paint.fillStyle = '#ffffff45';
    paint.fillRect(-12, -12, 2, 40);
    paint.restore();
  }

  function draw() {
    const palette = colors[root.dataset.theme] ?? colors.light;
    paint.fillStyle = palette.wall;
    paint.fillRect(0, 0, desk.width, desk.height);
    paint.fillStyle = palette.desk;
    paint.fillRect(0, floor, desk.width, desk.height - floor);
    paint.fillStyle = palette.edge;
    paint.fillRect(0, floor, desk.width, 2);
    paint.fillStyle = palette.stripe;
    paint.fillRect(target.left, floor + 2, target.right - target.left, 7);
    paint.fillStyle = palette.shadow;
    paint.beginPath();
    paint.ellipse(pose.x, floor + 8, 23, 4, 0, 0, turn);
    paint.fill();
    drawBottle();
  }

  function setPower(value) {
    power = Math.max(0, Math.min(1, value));
    powerFill.style.transform = `scaleX(${power})`;
    meter.setAttribute('aria-valuenow', (power * 100).toFixed(1));
  }

  function setState(next) {
    state = next;
    flip.textContent = next === 'charging' ? 'Release' : 'Flip';
    flip.setAttribute('aria-disabled', String(next === 'flying' || next === 'dragging'));
  }

  function trajectory(force, balancedPower) {
    const rise = 260 + 250 * force;
    const airtime = 2 * rise / gravity;
    const forward = 58 + 170 * force;
    const spin = turn * (1 + 0.95 * (force - balancedPower)) / airtime;
    function at(time) {
      return {
        x: restingPose.x + forward * time,
        y: restingPose.y - rise * time + gravity * time ** 2 / 2,
        angle: spin * time,
      };
    }

    let time = airtime / 2;
    let impact;
    let reach;
    do {
      time += step;
      impact = at(time);
      reach = (Math.abs(Math.cos(impact.angle)) * bottleHeight
             + Math.abs(Math.sin(impact.angle)) * bottleWidth) / 2;
    } while (impact.y + reach < floor);
    return { at, time, impact };
  }

  function makeTarget(center) {
    const halfWidth = Math.max(0.022, 0.061 - streak * 0.008);
    const min = center - halfWidth;
    const max = center + halfWidth;
    return {
      center, min, max,
      left: trajectory(min, center).impact.x,
      right: trajectory(max, center).impact.x,
    };
  }

  function showLandingRange() {
    const { min, max } = target;
    powerTarget.style.left = `${min * 100}%`;
    powerTarget.style.width = `${(max - min) * 100}%`;
    meter.setAttribute('aria-description', `Landing range ${(min * 100).toFixed(1)} to ${(max * 100).toFixed(1)} percent`);
  }

  function startAiming(mode) {
    cancelAnimationFrame(frameId);
    pose = restingPose;
    target = makeTarget(targetAnchor);
    showLandingRange();
    setPower(0);
    setState(mode);
    draw();

    const sliding = streak >= 5 && !reducedMotion.matches;
    if (mode !== 'charging' && !sliding) return;

    const start = performance.now();
    function aim(now) {
      const elapsed = now - start;
      if (sliding) {
        target = makeTarget(targetAnchor + 0.058 * Math.sin(elapsed / 500));
        showLandingRange();
        draw();
      }
      if (mode === 'charging') {
        const phase = (elapsed / 1250) % 2;
        setPower(1 - Math.abs(phase - 1));
      }
      frameId = requestAnimationFrame(aim);
    }
    frameId = requestAnimationFrame(aim);
  }

  function finish(miss) {
    const landed = !miss;
    streak = landed ? streak + 1 : 0;
    if (streak > best) {
      best = streak;
      try {
        localStorage.setItem(recordKey, String(best));
      } catch {
        // Keep the current visit's record in memory.
      }
    }
    streakLabel.textContent = String(streak);
    bestLabel.textContent = String(best);
    const nextChallenge = streak === 5 && !reducedMotion.matches ? ' The stripe now slides while you aim.' : '';
    status.textContent = miss || `Landed upright. Streak ${streak}.${nextChallenge}`;
    const side = Math.sin(pose.angle) < 0 ? -1 : 1;
    pose = { x: pose.x, y: floor - (landed ? bottleHeight : bottleWidth) / 2,
             angle: landed ? 0 : side * Math.PI / 2 };
    const alternatives = possibleTargets.filter(center => Math.abs(center - target.center) >= 0.09);
    targetAnchor = landed ? alternatives[Math.floor(Math.random() * alternatives.length)] : openingPower;
    target = makeTarget(targetAnchor);
    showLandingRange();
    draw();
    setState('ready');
  }

  function throwBottle() {
    cancelAnimationFrame(frameId);
    status.textContent = '';
    setState('flying');

    const { center, min, max } = target;
    const flight = trajectory(power, center);
    const start = performance.now();

    function advance(elapsed) {
      if (elapsed >= flight.time) {
        pose = flight.impact;
        const tilt = Math.atan2(Math.sin(pose.angle), Math.cos(pose.angle));
        let miss = '';
        if (power < min) miss = 'Landed short. Streak reset.';
        else if (power > max) miss = 'Overshot the stripe. Streak reset.';
        else if (Math.abs(tilt) > 0.49) miss = 'It tipped over. Streak reset.';
        finish(miss);
        return;
      }
      pose = flight.at(elapsed);
      draw();
      frameId = requestAnimationFrame(now => advance((now - start) / 1000));
    }

    if (reducedMotion.matches) advance(flight.time);
    else frameId = requestAnimationFrame(now => advance((now - start) / 1000));
  }

  desk.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || state === 'flying' || state === 'dragging') return;
    pointer = { id: event.pointerId, y: event.clientY };
    desk.setPointerCapture(event.pointerId);
    startAiming('dragging');
  });

  function updateDrag(event) {
    if (pointer?.id !== event.pointerId) return;
    const dragDistance = pointer.y - event.clientY;
    setPower(dragDistance / (desk.clientHeight * 0.46));
  }

  desk.addEventListener('pointermove', updateDrag);

  desk.addEventListener('pointerup', event => {
    if (pointer?.id !== event.pointerId) return;
    updateDrag(event);
    if (power >= 0.05) {
      pointer = undefined;
      throwBottle();
    } else cancelDrag(event);
  });

  function cancelDrag(event) {
    if (pointer?.id !== event.pointerId) return;
    cancelAnimationFrame(frameId);
    pointer = undefined;
    target = makeTarget(targetAnchor);
    showLandingRange();
    setPower(0);
    setState('ready');
    draw();
  }

  desk.addEventListener('pointercancel', cancelDrag);
  desk.addEventListener('lostpointercapture', cancelDrag);

  flip.addEventListener('click', () => {
    if (state === 'flying' || state === 'dragging') return;
    if (state === 'charging') {
      throwBottle();
      return;
    }

    startAiming('charging');
  });

  new MutationObserver(draw).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  bestLabel.textContent = String(best);
  showLandingRange();
  draw();
  game.hidden = false;
})();
