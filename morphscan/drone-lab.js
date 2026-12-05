import { addTestField, ballCenter, ballRadius, createDrone, createStage, maxSplayDegrees } from './drone-model.js?v=wheel-splay';

const get = (id) => document.getElementById(id);
const radians = (degrees) => degrees * Math.PI / 180;

const components = {
  chassis: {
    title: 'Chassis and wheel wells',
    copy: 'Three shallow pockets under the chassis house the ball modules in a triangular layout. A hinge lets each slide point outward. The slides change the height, and the hinges change the width of the wheel footprint.'
  },
  modules: {
    title: 'Retractable rubber balls',
    copy: 'A replaceable rubber tread wraps each sphere. Straight mounts let the modules tuck into their wells for tight spaces. Angle the mounts outward to widen the stance once there is room.'
  },
  camera: {
    title: '360° sensor head',
    copy: 'A low-profile top-mounted head turns a full circle in yaw. A depth camera maps surfaces, and a separate thermal sensor flags heat. Each frame needs the measured swivel angle, timestamp, and drone pose to align it to the map.'
  },
  rotors: {
    title: 'Guarded rotors',
    copy: 'Four guarded rotors lift the drone over obstacles and bring it to a landing position. After touchdown, the rotors stop and the three ball wheels take over.'
  }
};

function mountStage(host, options) {
  try {
    return createStage(host, options);
  } catch (error) {
    console.warn('3D rendering unavailable:', error.message);
    host.querySelector('canvas')?.remove();
    const image = document.createElement('img');
    image.src = './robot.webp';
    image.alt = 'MorphScan concept render';
    image.className = 'canvas-fallback';
    const note = document.createElement('p');
    note.className = 'fallback-note';
    note.textContent = 'WebGL is unavailable. The controls still show the model stages.';
    host.append(image, note);
    return null;
  }
}

const buildStage = mountStage(get('build-stage'), {
  background: 0x0c1726, position: [3.12, 2.42, 4.14], target: [0, -.07, 0],
  distance: [2.25, 10]
});
const buildDrone = createDrone();
buildStage?.scene.add(buildDrone.root);

const partButtons = Array.from(get('parts').querySelectorAll('button'));
function selectPart(partName) {
  const part = components[partName];
  for (const button of partButtons) button.setAttribute('aria-pressed', String(button.dataset.part === partName));
  get('part-title').textContent = part.title;
  get('part-copy').textContent = part.copy;
  buildDrone.highlight(partName);
  buildStage?.render();
}
for (const button of partButtons) {
  button.addEventListener('click', () => selectPart(button.dataset.part));
}
selectPart('chassis');

const buildExtension = get('build-extension');
const buildSplay = get('build-splay');
buildSplay.max = String(maxSplayDegrees);
function drawBuildStance() {
  const angle = Number(buildSplay.value);
  buildDrone.setGeometry(Number(buildExtension.value) / 100, 0, radians(angle));
  get('build-splay-value').value = angle + '°';
  buildSplay.setAttribute('aria-valuetext', angle + ' degrees outward');
  buildStage?.render();
}
buildExtension.addEventListener('input', drawBuildStance);
buildSplay.addEventListener('input', drawBuildStance);
drawBuildStance();

const explode = get('explode');
explode.addEventListener('click', () => {
  const expanded = explode.getAttribute('aria-pressed') !== 'true';
  explode.setAttribute('aria-pressed', String(expanded));
  explode.textContent = expanded ? 'Assemble' : 'Explode view';
  buildDrone.explode(expanded ? 1 : 0);
  buildStage?.render();
});

const field = mountStage(get('motion-stage'), {
  background: 0x040507, position: [3.1, 2.55, 7.35], target: [-.38, .72, 0],
  distance: [4, 23], fov: 37
});
const fieldDrone = createDrone();
field?.scene.add(fieldDrone.root);
const updateShadow = field && addTestField(field.scene);
const scrub = get('motion-scrub');
const play = get('motion-play');
const tread = get('tread');
const sweep = get('camera-sweep');
const bearing = get('camera-bearing');
const wideStance = get('wide-stance');
const wheelBearing = get('wheel-bearing');
const phaseText = get('motion-phase');
const phaseCopy = get('motion-caption');
const groundHeight = (extension, splay = 0) => ballRadius - ballCenter(extension, splay);
const mix = (start, end, fraction) => start + (end - start) * fraction;
const ease = (x) => x * x * (3 - 2 * x);
const lowExtension = .22;
const landingX = -2.62;
const exitX = 3.34;
const phases = [
  { name: 'Fly', caption: 'The ball modules are tucked up in flight.' },
  { name: 'Land', caption: 'The modules extend for touchdown; then the rotors wind down.' },
  { name: 'Retract', caption: 'The guided slides shorten. The chassis lowers while the rubber balls stay on the floor.' },
  { name: 'Roll under', caption: 'The low stance clears the bar. The rubber surface reduces slip in this model.' },
  { name: 'Extend', caption: 'Past the bar, the modules extend to restore ground clearance.' }
];

function steps() {
  const rollingTime = tread.value === 'rubber' ? 4.2 : 5.8;
  return [0, 2.8, 5.3, 6.9, 6.9 + rollingTime, 8.6 + rollingTime, 9.6 + rollingTime];
}

const stepButtons = phases.map((phase, index) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = phase.name;
  button.addEventListener('click', () => {
    const times = steps();
    elapsed = index === phases.length - 1 ? times.at(-1) : times[index];
    pause();
    draw();
  });
  get('motion-steps').append(button);
  return button;
});

let elapsed = 0;
let playing = false;
let previousTick = 0;
let frame = 0;

function draw() {
  const times = steps();
  const last = times.at(-1);
  const phase = elapsed >= times[4] ? 4 : times.findIndex((time) => time > elapsed) - 1;
  const fraction = Math.min(1, (elapsed - times[phase]) / (times[phase + 1] - times[phase]));
  const softened = ease(fraction);
  let x = landingX;
  let height;
  let extension = 1;
  let angle = 0;
  let propeller = 0;
  let rolling = 0;

  switch (phase) {
    case 0:
      x = mix(-4.05, -2.92, softened);
      extension = 0;
      height = mix(1.89, 1.58, softened);
      propeller = elapsed * 28;
      break;
    case 1:
      x = mix(-2.92, landingX, softened);
      extension = Math.min(1, fraction * 1.7);
      height = mix(1.58, groundHeight(1), softened);
      propeller = times[1] * 28 + Math.sin(fraction * Math.PI / 2) * 31;
      break;
    case 2:
      extension = mix(1, lowExtension, softened);
      height = groundHeight(extension);
      break;
    case 3:
      extension = lowExtension;
      x = mix(landingX, exitX, softened);
      rolling = x - landingX;
      height = groundHeight(extension);
      break;
    default:
      extension = mix(lowExtension, 1, softened);
      angle = wideStance.checked ? maxSplayDegrees * softened : 0;
      height = groundHeight(extension, radians(angle));
      x = exitX;
      rolling = exitX - landingX;
  }

  const traction = tread.value === 'rubber' ? .94 : .68;
  fieldDrone.root.position.set(x, height, 0);
  fieldDrone.root.rotation.y = 1.57;
  fieldDrone.setGeometry(extension, rolling / (ballRadius * traction), radians(angle));
  fieldDrone.spin(propeller);
  const turn = sweep.checked ? elapsed / 4.4 : 0;
  fieldDrone.aim(turn * Math.PI * 2, sweep.checked);
  bearing.value = Math.floor(turn * 360) % 360 + '°';
  wheelBearing.value = Math.round(angle) + '°';
  updateShadow?.(x, 0, height);
  field?.trackX(mix(.42, x, .7));
  field?.render();

  scrub.value = Math.round(elapsed / last * Number(scrub.max));
  scrub.setAttribute('aria-valuetext', elapsed.toFixed(1) + ' seconds, ' + phases[phase].name);
  const label = phases[phase].name;
  let copy = phases[phase].caption;
  if (phase === 3 && tread.value === 'smooth') copy = 'The smooth shell slips more. It takes longer to cover the same ground.';
  if (phase === 4 && wideStance.checked) copy = 'Past the bar, the slides extend and the hinges angle the wheels outward to widen the stance.';
  if (phaseText.textContent !== label) phaseText.textContent = label;
  if (phaseCopy.textContent !== copy) phaseCopy.textContent = copy;
  for (const [index, button] of stepButtons.entries()) {
    button.setAttribute('aria-pressed', String(index === phase));
  }
}

function pause() {
  playing = false;
  previousTick = 0;
  cancelAnimationFrame(frame);
  play.textContent = elapsed >= steps().at(-1) ? 'Replay demonstration' : elapsed ? 'Continue demonstration' : 'Play demonstration';
}

function tick(now) {
  if (!playing) return;
  if (previousTick) elapsed = Math.min(elapsed + Math.min(.08, (now - previousTick) / 1000), steps().at(-1));
  previousTick = now;
  draw();
  if (elapsed >= steps().at(-1)) {
    pause();
    return;
  }
  frame = requestAnimationFrame(tick);
}

play.addEventListener('click', () => {
  if (playing) {
    pause();
    return;
  }
  if (elapsed >= steps().at(-1)) elapsed = 0;
  playing = true;
  play.textContent = 'Pause demonstration';
  frame = requestAnimationFrame(tick);
});

get('motion-reset').addEventListener('click', () => {
  elapsed = 0;
  pause();
  draw();
});

scrub.addEventListener('input', () => {
  elapsed = Number(scrub.value) / Number(scrub.max) * steps().at(-1);
  pause();
  draw();
});

tread.addEventListener('change', () => {
  elapsed = Number(scrub.value) / Number(scrub.max) * steps().at(-1);
  fieldDrone.setTread(tread.value === 'rubber');
  draw();
});
sweep.addEventListener('change', draw);
wideStance.addEventListener('change', draw);
draw();
