import { createRoom } from './scene.js?v=rounded-frame';
import { dock, planScan, targets } from './scenario.js?v=person-focus';

const get = (id) => document.getElementById(id);
const host = get('viewport');
const geometry = get('geometry');
const status = get('status');
const scan = get('scan');
const targetButtons = [];
const pins = [];
const results = new Map();
let selected = targets[0];
let running = false;
let runNumber = 0;
let room;

for (const [index, target] of targets.entries()) {
  const number = String(index + 1).padStart(2, '0');
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'target';
  const code = document.createElement('span');
  code.textContent = number;
  const name = document.createElement('span');
  name.textContent = target.name;
  const dot = document.createElement('i');
  dot.setAttribute('aria-hidden', 'true');
  button.append(code, name, dot);
  button.addEventListener('click', () => select(target));
  get('targets').append(button);
  targetButtons.push({ target, button });

  const pin = document.createElement('button');
  pin.type = 'button';
  pin.className = 'pin';
  pin.textContent = number;
  pin.setAttribute('aria-label', 'Select ' + target.name + ' on map');
  pin.addEventListener('click', () => select(target));
  host.append(pin);
  pins.push({ target, button: pin });
}

try {
  room = createRoom(host, pins);
} catch (error) {
  console.warn('3D renderer unavailable:', error.message);
  host.querySelector('canvas')?.remove();
  for (const { button } of pins) button.hidden = true;
  get('map-fallback').hidden = false;
  get('top-view').disabled = true;
  get('focus-person').disabled = true;
  get('reset-view').disabled = true;
  get('map-help').textContent = 'Use the inspection target list.';
}

const topView = get('top-view');
topView.addEventListener('click', () => {
  const top = topView.getAttribute('aria-pressed') !== 'true';
  topView.setAttribute('aria-pressed', String(top));
  room?.setView(top);
});
get('reset-view').addEventListener('click', () => {
  topView.setAttribute('aria-pressed', 'false');
  room?.setView();
});
get('focus-person').addEventListener('click', () => {
  topView.setAttribute('aria-pressed', 'false');
  room?.focusPerson();
});
room?.onOrbit(() => topView.setAttribute('aria-pressed', 'false'));

function select(target) {
  if (running) return;
  selected = target;
  status.textContent = 'Ready to scan.';
  refresh();
}

function key(target) {
  return geometry.value + ':' + target.id;
}

function refresh() {
  const plan = planScan(selected, geometry.value);
  const result = results.get(key(selected));
  for (const { target, button } of [...targetButtons, ...pins]) {
    const complete = results.get(key(target))?.complete === true;
    button.setAttribute('aria-pressed', String(target === selected));
    button.dataset.complete = String(complete);
    button.disabled = running;
    room?.mark(target, complete);
  }
  get('target-title').textContent = selected.name;
  get('target-copy').textContent = selected.copy;
  get('target-state').textContent = result ? (result.complete ? 'Evidence collected' : 'Partial coverage') : 'Needs scan';
  get('target-state').dataset.complete = String(result?.complete === true);
  get('plan').textContent = 'Planned approach · ' + plan.name;
  scan.disabled = running;
  geometry.disabled = running;
  room?.path(plan.route);
  showEvidence(result);
}

function showEvidence(result) {
  const evidence = get('evidence');
  const image = get('evidence-image');
  evidence.hidden = !result;
  get('evidence-photo').hidden = !result?.image;
  if (!result) return;
  if (result.image) {
    image.src = result.image;
    image.alt = 'Simulated camera view of the ' + selected.name.toLowerCase();
  }
  get('outcome').textContent = result.complete ? 'Coverage threshold met.' : 'Coverage remains below the 85% threshold.';
  const metrics = [
    ['Coverage', selected.initial + '% → ' + result.coverage + '%'],
    ['Time', result.seconds + ' s'],
    ['Energy', result.energy.toFixed(2) + ' Wh']
  ];
  get('metrics').replaceChildren(...metrics.map(([label, value]) => {
    const box = document.createElement('div');
    const caption = document.createElement('dt');
    const reading = document.createElement('dd');
    caption.textContent = label;
    reading.textContent = value;
    box.append(caption, reading);
    return box;
  }));
}

geometry.addEventListener('change', () => {
  room?.pose();
  status.textContent = 'Geometry changed. Ready to scan.';
  refresh();
});

get('reset-sim').addEventListener('click', () => {
  runNumber++;
  running = false;
  results.clear();
  geometry.value = 'adaptive';
  selected = targets[0];
  room?.pose();
  get('progress').hidden = true;
  get('reset-view').click();
  status.textContent = 'Demo reset. Ready to scan.';
  refresh();
});

scan.addEventListener('click', () => {
  if (running) return;
  const target = selected;
  const plan = planScan(target, geometry.value);
  const resultKey = key(target);
  const progress = get('progress');
  const fill = get('progress-fill');
  const thisRun = ++runNumber;
  const startedAt = performance.now();
  const duration = matchMedia('(prefers-reduced-motion: reduce)').matches ? 200 : 3000;
  const targetYaw = Math.atan2(plan.end[0] - target.point[0], plan.end[2] - target.point[2]);
  let capturing = false;

  running = true;
  progress.hidden = false;
  fill.style.width = '0%';
  status.textContent = plan.mode === 'air' ? 'Flying to the viewing position…' : 'Rolling to the viewing position…';
  refresh();

  function animate(now) {
    if (thisRun !== runNumber) return;
    const elapsed = Math.min(1, (now - startedAt) / duration);
    fill.style.width = (elapsed * 100) + '%';

    if (elapsed < .8) {
      const step = (elapsed / .8) * (plan.route.length - 1);
      const start = plan.route[Math.floor(step)];
      const end = plan.route[Math.floor(step) + 1];
      const portion = step % 1;
      const point = start.map((value, axis) => value + (end[axis] - value) * portion);
      const yaw = Math.atan2(start[0] - end[0], start[2] - end[2]);
      room?.pose(point, plan.mode === 'air' ? 'flight' : 'neutral', 1, yaw);
    } else {
      if (!capturing) {
        capturing = true;
        status.textContent = plan.adaptive ? 'Adjusting wheel geometry and capturing evidence…' : 'Capturing evidence…';
      }
      room?.pose(plan.end, plan.stance, (elapsed - .8) / .2, targetYaw);
    }

    if (elapsed < 1) {
      requestAnimationFrame(animate);
      return;
    }

    let image;
    try {
      image = room?.capture(plan, target);
    } catch (error) {
      console.warn('Preview capture unavailable:', error.message);
    }
    const complete = plan.coverage >= 85;
    results.set(resultKey, { ...plan, image, complete });
    running = false;
    progress.hidden = true;
    refresh();
    status.textContent = complete ? 'Scan complete. Evidence added to the map.' : 'Scan complete. Coverage remains incomplete.';
  }

  requestAnimationFrame(animate);
});

refresh();
