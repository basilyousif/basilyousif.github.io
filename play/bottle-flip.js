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
  const restingPose = { x: 253, y: floor - bottleHeight / 2, angle: 0 };
  const colors = {
    light: { wall: '#edf1ee', desk: '#d2dbd2', edge: '#b1beb2', shadow: '#263d3628' },
    dark: { wall: '#222b28', desk: '#303c36', edge: '#4e6056', shadow: '#0e151380' },
  };

  let pose = restingPose;
  let state = 'ready';
  let pointer;
  let power = 0;
  let frameId;
  let streak = 0;
  let best = 0;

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
    paint.fillStyle = palette.shadow;
    paint.beginPath();
    paint.ellipse(pose.x, floor + 8, 23, 4, 0, 0, turn);
    paint.fill();
    drawBottle();
  }

  function setPower(value) {
    power = Math.max(0, Math.min(1, value));
    powerFill.style.transform = `scaleX(${power})`;
    meter.setAttribute('aria-valuenow', String(Math.round(power * 100)));
  }

  function setState(next) {
    state = next;
    flip.textContent = next === 'charging' ? 'Release' : 'Flip';
    flip.setAttribute('aria-disabled', String(next === 'flying' || next === 'dragging'));
  }

  function landingRange() {
    const taper = Math.min(0.025, Math.max(0, streak - 2) * 0.004);
    return { min: 0.54 + taper, max: 0.69 - taper };
  }

  function showLandingRange() {
    const { min, max } = landingRange();
    powerTarget.style.left = `${min * 100}%`;
    powerTarget.style.width = `${(max - min) * 100}%`;
    meter.setAttribute('aria-description', `Landing range ${Math.round(min * 100)} to ${Math.round(max * 100)} percent`);
  }

  function finish(landed) {
    streak = landed ? streak + 1 : 0;
    best = Math.max(streak, best);
    streakLabel.textContent = String(streak);
    bestLabel.textContent = String(best);
    status.textContent = landed ? `Landed upright. Streak ${streak}.` : 'It tipped over. Try another flip.';
    const side = Math.sin(pose.angle) < 0 ? -1 : 1;
    pose = { x: pose.x, y: floor - (landed ? bottleHeight : bottleWidth) / 2,
             angle: landed ? 0 : side * Math.PI / 2 };
    showLandingRange();
    draw();
    setState('ready');
  }

  function throwBottle() {
    cancelAnimationFrame(frameId);
    status.textContent = '';
    setState('flying');

    const rise = 260 + 250 * power;
    const airtime = 2 * rise / gravity;
    const spin = turn * (0.42 + 0.95 * power) / airtime;
    const start = performance.now();
    const { min, max } = landingRange();
    const inRange = power >= min && power <= max;
    let simulated = 0;

    function advance(time) {
      while (simulated < time) {
        simulated += step;
        const angle = spin * simulated;
        const x = restingPose.x + 108 * simulated;
        const y = restingPose.y - rise * simulated + gravity * simulated ** 2 / 2;
        const reach = (Math.abs(Math.cos(angle)) * bottleHeight + Math.abs(Math.sin(angle)) * bottleWidth) / 2;
        pose = { x, y, angle };
        if (simulated >= airtime / 2 && y + reach >= floor) {
          const tilt = Math.atan2(Math.sin(angle), Math.cos(angle));
          finish(inRange && Math.abs(tilt) <= 0.49);
          return;
        }
      }
      draw();
      frameId = requestAnimationFrame(now => advance((now - start) / 1000));
    }

    if (reducedMotion.matches) advance(airtime + 0.3);
    else frameId = requestAnimationFrame(now => advance((now - start) / 1000));
  }

  desk.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || state === 'flying' || state === 'dragging') return;
    cancelAnimationFrame(frameId);
    pointer = { id: event.pointerId, y: event.clientY };
    desk.setPointerCapture(event.pointerId);
    pose = restingPose;
    setPower(0);
    setState('dragging');
    draw();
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
    pointer = undefined;
    if (power >= 0.05) throwBottle();
    else setState('ready');
  });

  function cancelDrag(event) {
    if (pointer?.id !== event.pointerId) return;
    pointer = undefined;
    setPower(0);
    setState('ready');
  }

  desk.addEventListener('pointercancel', cancelDrag);
  desk.addEventListener('lostpointercapture', cancelDrag);

  flip.addEventListener('click', () => {
    if (state === 'flying' || state === 'dragging') return;
    if (state === 'charging') {
      throwBottle();
      return;
    }

    pose = restingPose;
    draw();
    setPower(0);
    setState('charging');
    const started = performance.now();
    function charge(now) {
      const phase = ((now - started) / 1250) % 2;
      setPower(1 - Math.abs(phase - 1));
      frameId = requestAnimationFrame(charge);
    }
    frameId = requestAnimationFrame(charge);
  });

  new MutationObserver(draw).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  showLandingRange();
  draw();
  game.hidden = false;
})();
